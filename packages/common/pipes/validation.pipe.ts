import { iterate } from 'iterare';
import { types } from 'util';
import { Optional } from '../decorators';
import { Injectable } from '../decorators/core';
import { HttpStatus } from '../enums/http-status.enum';
import { ClassTransformOptions } from '../interfaces/external/class-transform-options.interface';
import { TransformerPackage } from '../interfaces/external/transformer-package.interface';
import { ValidationError } from '../interfaces/external/validation-error.interface';
import { ValidatorOptions } from '../interfaces/external/validator-options.interface';
import { ValidatorPackage } from '../interfaces/external/validator-package.interface';
import {
  ArgumentMetadata,
  PipeTransform,
} from '../interfaces/features/pipe-transform.interface';
import { Type } from '../interfaces/type.interface';
import {
  ErrorHttpStatusCode,
  HttpErrorByCode,
} from '../utils/http-error-by-code.util';
import { loadPackage } from '../utils/load-package.util';
import { isNil, isUndefined } from '../utils/shared.utils';

/**
 * ValidationPipe 的配置选项接口
 *
 * 继承自 class-validator 的 ValidatorOptions，添加了额外的配置项
 *
 * @publicApi
 */
export interface ValidationPipeOptions extends ValidatorOptions {
  /**
   * 是否自动转换有效载荷为 DTO 类实例
   * 启用后，传入的普通对象会被转换为对应的类实例
   */
  transform?: boolean;

  /**
   * 是否禁用详细的错误消息
   * 设为 true 时，验证失败只返回状态码，不包含具体错误信息
   */
  disableErrorMessages?: boolean;

  /**
   * class-transformer 的转换选项
   */
  transformOptions?: ClassTransformOptions;

  /**
   * 验证失败时响应的 HTTP 状态码
   */
  errorHttpStatusCode?: ErrorHttpStatusCode;

  /**
   * 自定义异常工厂函数
   * @param errors - 验证错误数组
   * @returns 要抛出的异常对象
   */
  exceptionFactory?: (errors: ValidationError[]) => any;

  /**
   * 是否验证自定义装饰器的参数
   * 默认情况下，使用自定义装饰器的参数不会被验证
   */
  validateCustomDecorators?: boolean;

  /**
   * 预期的类型
   * 可以覆盖参数元数据中的 metatype
   */
  expectedType?: Type<any>;

  /**
   * 自定义的验证器包
   * 默认使用 class-validator
   */
  validatorPackage?: ValidatorPackage;

  /**
   * 自定义的转换器包
   * 默认使用 class-transformer
   */
  transformerPackage?: TransformerPackage;
}

/**
 * class-validator 包的引用
 */
let classValidator: ValidatorPackage = {} as any;

/**
 * class-transformer 包的引用
 */
let classTransformer: TransformerPackage = {} as any;

/**
 * 内置 JavaScript 类型列表
 * 在剥离原型时需要排除这些类型，避免与 Jest 的 useFakeTimers 等测试框架冲突
 */
const BUILT_IN_TYPES = [Date, RegExp, Error, Map, Set, WeakMap, WeakSet];

/**
 * ValidationPipe - 验证管道
 *
 * 这是 NestJS 中最强大的内置管道，用于对请求数据进行验证和转换。
 * 它结合了 class-validator 和 class-transformer 库，提供声明式的数据验证。
 *
 * 核心特性：
 * - 基于装饰器的声明式验证（使用 class-validator）
 * - 自动类型转换（使用 class-transformer）
 * - 支持白名单（过滤未声明的属性）
 * - 支持嵌套对象验证
 * - 支持数组验证
 * - 可定制的错误消息和响应
 *
 * 依赖安装：
 * ```bash
 * npm install class-validator class-transformer
 * ```
 *
 * 使用示例：
 * ```typescript
 * import { ValidationPipe } from '@nestjs/common';
 * import { IsString, IsInt, Min, Max, IsEmail, IsOptional } from 'class-validator';
 *
 * // 1. 定义 DTO（数据传输对象）
 * class CreateUserDto {
 *   @IsString()
 *   name: string;
 *
 *   @IsEmail()
 *   email: string;
 *
 *   @IsInt()
 *   @Min(0)
 *   @Max(120)
 *   age: number;
 *
 *   @IsOptional()
 *   @IsString()
 *   bio?: string;
 * }
 *
 * // 2. 在控制器中使用
 * @Controller('users')
 * export class UsersController {
 *   // 示例1：在参数级别使用
 *   @Post()
 *   create(@Body(new ValidationPipe()) createUserDto: CreateUserDto) {
 *     return this.usersService.create(createUserDto);
 *   }
 *
 *   // 示例2：使用自动转换
 *   @Post('with-transform')
 *   createWithTransform(
 *     @Body(new ValidationPipe({ transform: true }))
 *     createUserDto: CreateUserDto,
 *   ) {
 *     // createUserDto 是 CreateUserDto 的实例，不是普通对象
 *     console.log(createUserDto instanceof CreateUserDto); // true
 *     return this.usersService.create(createUserDto);
 *   }
 *
 *   // 示例3：白名单模式（过滤额外字段）
 *   @Post('whitelist')
 *   createWhitelist(
 *     @Body(new ValidationPipe({ whitelist: true }))
 *     createUserDto: CreateUserDto,
 *   ) {
 *     // 请求体中未在 DTO 中声明的字段会被自动移除
 *     return this.usersService.create(createUserDto);
 *   }
 *
 *   // 示例4：禁止额外字段
 *   @Post('strict')
 *   createStrict(
 *     @Body(new ValidationPipe({
 *       whitelist: true,
 *       forbidNonWhitelisted: true, // 有额外字段时抛出错误
 *     }))
 *     createUserDto: CreateUserDto,
 *   ) {
 *     return this.usersService.create(createUserDto);
 *   }
 * }
 *
 * // 3. 全局使用（在 main.ts 中）
 * async function bootstrap() {
 *   const app = await NestFactory.create(AppModule);
 *
 *   // 推荐的全局配置
 *   app.useGlobalPipes(new ValidationPipe({
 *     whitelist: true,           // 自动过滤额外字段
 *     forbidNonWhitelisted: true, // 额外字段时抛出错误
 *     transform: true,            // 自动转换类型
 *     transformOptions: {
 *       enableImplicitConversion: true, // 启用隐式类型转换
 *     },
 *   }));
 *
 *   await app.listen(3000);
 * }
 * ```
 *
 * 常用的 class-validator 装饰器：
 * ```typescript
 * // 字符串验证
 * @IsString()         // 必须是字符串
 * @IsEmail()          // 必须是有效邮箱
 * @IsUrl()            // 必须是有效 URL
 * @Length(min, max)   // 字符串长度范围
 * @Matches(regex)     // 匹配正则表达式
 *
 * // 数字验证
 * @IsInt()            // 必须是整数
 * @IsNumber()         // 必须是数字
 * @Min(value)         // 最小值
 * @Max(value)         // 最大值
 *
 * // 布尔验证
 * @IsBoolean()        // 必须是布尔值
 *
 * // 数组验证
 * @IsArray()          // 必须是数组
 * @ArrayMinSize(n)    // 数组最小长度
 * @ArrayMaxSize(n)    // 数组最大长度
 *
 * // 嵌套对象验证
 * @ValidateNested()   // 验证嵌套对象
 * @Type(() => Class)  // 指定嵌套对象类型（来自 class-transformer）
 *
 * // 可选/条件验证
 * @IsOptional()       // 字段可选
 * @ValidateIf(cond)   // 条件验证
 * ```
 *
 * @publicApi
 */
@Injectable()
export class ValidationPipe implements PipeTransform<any> {
  /**
   * 是否启用自动转换
   */
  protected isTransformEnabled: boolean;

  /**
   * 是否禁用详细错误输出
   */
  protected isDetailedOutputDisabled?: boolean;

  /**
   * class-validator 的验证选项
   */
  protected validatorOptions: ValidatorOptions;

  /**
   * class-transformer 的转换选项
   */
  protected transformOptions: ClassTransformOptions | undefined;

  /**
   * 验证失败时的 HTTP 状态码
   */
  protected errorHttpStatusCode: ErrorHttpStatusCode;

  /**
   * 预期的目标类型
   */
  protected expectedType: Type<any> | undefined;

  /**
   * 异常工厂函数
   */
  protected exceptionFactory: (errors: ValidationError[]) => any;

  /**
   * 是否验证自定义装饰器
   */
  protected validateCustomDecorators: boolean;

  /**
   * 创建 ValidationPipe 实例
   *
   * @param options - 管道配置选项
   */
  constructor(@Optional() options?: ValidationPipeOptions) {
    options = options || {};
    const {
      transform,
      disableErrorMessages,
      errorHttpStatusCode,
      expectedType,
      transformOptions,
      validateCustomDecorators,
      ...validatorOptions
    } = options;

    // 默认禁用 forbidUnknownValues 以避免意外的验证失败
    // 参见: https://github.com/nestjs/nest/issues/10683#issuecomment-1413690508
    this.validatorOptions = { forbidUnknownValues: false, ...validatorOptions };

    this.isTransformEnabled = !!transform;
    this.transformOptions = transformOptions;
    this.isDetailedOutputDisabled = disableErrorMessages;
    this.validateCustomDecorators = validateCustomDecorators || false;
    this.errorHttpStatusCode = errorHttpStatusCode || HttpStatus.BAD_REQUEST;
    this.expectedType = expectedType;
    this.exceptionFactory =
      options.exceptionFactory || this.createExceptionFactory();

    // 加载验证器和转换器包
    classValidator = this.loadValidator(options.validatorPackage);
    classTransformer = this.loadTransformer(options.transformerPackage);
  }

  /**
   * 加载验证器包
   *
   * @param validatorPackage - 自定义验证器包（可选）
   * @returns 验证器包
   */
  protected loadValidator(
    validatorPackage?: ValidatorPackage,
  ): ValidatorPackage {
    return (
      validatorPackage ??
      loadPackage('class-validator', 'ValidationPipe', () =>
        require('class-validator'),
      )
    );
  }

  /**
   * 加载转换器包
   *
   * @param transformerPackage - 自定义转换器包（可选）
   * @returns 转换器包
   */
  protected loadTransformer(
    transformerPackage?: TransformerPackage,
  ): TransformerPackage {
    return (
      transformerPackage ??
      loadPackage('class-transformer', 'ValidationPipe', () =>
        require('class-transformer'),
      )
    );
  }

  /**
   * 转换方法 - 管道的核心处理逻辑
   *
   * 处理流程：
   * 1. 确定目标类型（metatype）
   * 2. 检查是否需要验证
   * 3. 将普通对象转换为类实例
   * 4. 执行验证
   * 5. 根据配置返回实例或原始值
   *
   * @param value - 当前处理的参数值
   * @param metadata - 参数元数据
   * @returns 验证/转换后的值
   */
  public async transform(value: any, metadata: ArgumentMetadata) {
    // 如果指定了预期类型，覆盖元数据中的 metatype
    if (this.expectedType) {
      metadata = { ...metadata, metatype: this.expectedType };
    }

    const metatype = metadata.metatype;

    // 如果没有 metatype 或不需要验证，处理原始类型转换
    if (!metatype || !this.toValidate(metadata)) {
      return this.isTransformEnabled
        ? this.transformPrimitive(value, metadata)
        : value;
    }

    const originalValue = value;
    // 将 null/undefined 转换为空对象以便验证
    value = this.toEmptyIfNil(value, metatype);

    const isNil = value !== originalValue;
    const isPrimitive = this.isPrimitive(value);

    // 清理原型链上的危险属性
    this.stripProtoKeys(value);

    // 使用 class-transformer 将普通对象转换为类实例
    let entity = classTransformer.plainToInstance(
      metatype,
      value,
      this.transformOptions,
    );

    const originalEntity = entity;
    const isCtorNotEqual = entity.constructor !== metatype;

    // 处理构造函数不匹配的情况
    if (isCtorNotEqual && !isPrimitive) {
      entity.constructor = metatype;
    } else if (isCtorNotEqual) {
      // 当 entity 是原始值时，临时创建一个带有正确构造函数的对象用于验证
      entity = { constructor: metatype };
    }

    // 执行验证
    const errors = await this.validate(entity, this.validatorOptions);
    if (errors.length > 0) {
      throw await this.exceptionFactory(errors);
    }

    // SWC 编译时需要空字符串进行验证（避免错误）
    // 如果原始值是 undefined 且实体是空字符串，恢复原始值
    // 参见: https://github.com/nestjs/nest/issues/14430
    if (originalValue === undefined && originalEntity === '') {
      return originalValue;
    }

    // 如果值是原始类型且验证成功，恢复原始实体
    if (isPrimitive) {
      entity = originalEntity;
    }

    // 如果启用了转换，返回类实例
    if (this.isTransformEnabled) {
      return entity;
    }

    // 如果原始值是 null/undefined，恢复它
    if (isNil) {
      return originalValue;
    }

    // 检查是否需要将实体转换回普通对象
    // 如果 validatorOptions 有超过 1 个键（forbidUnknownValues 默认为 false）则进行转换
    const shouldTransformToPlain =
      Object.keys(this.validatorOptions).length > 1;
    return shouldTransformToPlain
      ? classTransformer.classToPlain(entity, this.transformOptions)
      : value;
  }

  /**
   * 创建默认的异常工厂函数
   *
   * @returns 异常工厂函数
   */
  public createExceptionFactory() {
    return (validationErrors: ValidationError[] = []) => {
      // 如果禁用详细输出，只返回状态码
      if (this.isDetailedOutputDisabled) {
        return new HttpErrorByCode[this.errorHttpStatusCode]();
      }
      // 展平验证错误为字符串数组
      const errors = this.flattenValidationErrors(validationErrors);
      return new HttpErrorByCode[this.errorHttpStatusCode](errors);
    };
  }

  /**
   * 判断是否需要对该参数进行验证
   *
   * @param metadata - 参数元数据
   * @returns 如果需要验证返回 true
   */
  protected toValidate(metadata: ArgumentMetadata): boolean {
    const { metatype, type } = metadata;
    // 自定义装饰器的参数默认不验证（除非显式启用）
    if (type === 'custom' && !this.validateCustomDecorators) {
      return false;
    }
    // 原始类型和内置类型不需要验证
    const types = [String, Boolean, Number, Array, Object, Buffer, Date];
    return !types.some(t => metatype === t) && !isNil(metatype);
  }

  /**
   * 转换原始类型值
   *
   * 用于 param 和 query 参数的自动类型转换
   *
   * @param value - 原始值
   * @param metadata - 参数元数据
   * @returns 转换后的值
   */
  protected transformPrimitive(value: any, metadata: ArgumentMetadata) {
    // 顶级 query/param 对象不做修改
    if (!metadata.data) {
      return value;
    }
    const { type, metatype } = metadata;
    // 只处理 param 和 query 类型
    if (type !== 'param' && type !== 'query') {
      return value;
    }
    // 布尔类型转换
    if (metatype === Boolean) {
      if (isUndefined(value)) {
        // 可选布尔值保持 undefined
        return undefined;
      }
      // 任何非 'true' 的假值都转换为 false
      return value === true || value === 'true';
    }
    // 数字类型转换
    if (metatype === Number) {
      if (isUndefined(value)) {
        // 可选数字值保持 undefined
        return undefined;
      }
      return +value;
    }
    // 字符串类型转换
    if (metatype === String && !isUndefined(value)) {
      return String(value);
    }
    return value;
  }

  /**
   * 将 null/undefined 值转换为空对象或空字符串
   *
   * @param value - 输入值
   * @param metatype - 目标类型
   * @returns 转换后的值
   */
  protected toEmptyIfNil<T = any, R = T>(
    value: T,
    metatype: Type<unknown> | object,
  ): R | object | string {
    if (!isNil(value)) {
      return value as any as R;
    }
    // 如果 metatype 是类，返回空对象
    if (
      typeof metatype === 'function' ||
      (metatype && 'prototype' in metatype && metatype.prototype?.constructor)
    ) {
      return {} as object;
    }
    // SWC 编译时，对于非类的 metatype（如枚举），需要返回空字符串
    // 参见: https://github.com/nestjs/nest/issues/12680
    return '';
  }

  /**
   * 清理对象的原型链属性
   *
   * 防止原型污染攻击，删除 __proto__、prototype 和 constructor 属性
   *
   * @param value - 要清理的值
   */
  protected stripProtoKeys(value: any) {
    // 跳过 null、非对象和 TypedArray
    if (
      value == null ||
      typeof value !== 'object' ||
      types.isTypedArray(value)
    ) {
      return;
    }

    // 跳过内置 JavaScript 类型以避免 Jest useFakeTimers 冲突
    if (BUILT_IN_TYPES.some(type => value instanceof type)) {
      return;
    }

    // 递归处理数组
    if (Array.isArray(value)) {
      for (const v of value) {
        this.stripProtoKeys(v);
      }
      return;
    }

    // 删除危险的原型污染键
    delete value.__proto__;
    delete value.prototype;

    // 只删除非内置类型的 constructor
    const constructorType = value?.constructor;
    if (constructorType && !BUILT_IN_TYPES.includes(constructorType)) {
      delete value.constructor;
    }

    // 递归处理对象属性
    for (const key in value) {
      this.stripProtoKeys(value[key]);
    }
  }

  /**
   * 判断值是否为原始类型
   *
   * @param value - 要检查的值
   * @returns 如果是 number、boolean 或 string 返回 true
   */
  protected isPrimitive(value: unknown): boolean {
    return ['number', 'boolean', 'string'].includes(typeof value);
  }

  /**
   * 执行验证
   *
   * @param object - 要验证的对象
   * @param validatorOptions - 验证选项
   * @returns 验证错误数组
   */
  protected validate(
    object: object,
    validatorOptions?: ValidatorOptions,
  ): Promise<ValidationError[]> | ValidationError[] {
    return classValidator.validate(object, validatorOptions);
  }

  /**
   * 展平验证错误为字符串数组
   *
   * @param validationErrors - 验证错误数组
   * @returns 错误消息字符串数组
   */
  protected flattenValidationErrors(
    validationErrors: ValidationError[],
  ): string[] {
    return iterate(validationErrors)
      .map(error => this.mapChildrenToValidationErrors(error))
      .flatten()
      .filter(item => !!item.constraints)
      .map(item => Object.values(item.constraints!))
      .flatten()
      .toArray();
  }

  /**
   * 递归映射子验证错误
   *
   * @param error - 验证错误
   * @param parentPath - 父级属性路径
   * @returns 展平的验证错误数组
   */
  protected mapChildrenToValidationErrors(
    error: ValidationError,
    parentPath?: string,
  ): ValidationError[] {
    if (!(error.children && error.children.length)) {
      return [error];
    }
    const validationErrors: ValidationError[] = [];
    parentPath = parentPath
      ? `${parentPath}.${error.property}`
      : error.property;
    for (const item of error.children) {
      if (item.children && item.children.length) {
        validationErrors.push(
          ...this.mapChildrenToValidationErrors(item, parentPath),
        );
      }
      validationErrors.push(
        this.prependConstraintsWithParentProp(parentPath, item),
      );
    }
    return validationErrors;
  }

  /**
   * 在约束消息前添加父属性路径
   *
   * @param parentPath - 父级属性路径
   * @param error - 验证错误
   * @returns 带路径前缀的验证错误
   */
  protected prependConstraintsWithParentProp(
    parentPath: string,
    error: ValidationError,
  ): ValidationError {
    const constraints = {};
    for (const key in error.constraints) {
      constraints[key] = `${parentPath}.${error.constraints[key]}`;
    }
    return {
      ...error,
      constraints,
    };
  }
}
