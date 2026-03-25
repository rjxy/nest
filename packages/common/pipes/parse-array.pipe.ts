import { Injectable } from '../decorators/core/injectable.decorator';
import { Optional } from '../decorators/core/optional.decorator';
import { HttpStatus } from '../enums/http-status.enum';
import { Type } from '../interfaces';
import {
  ArgumentMetadata,
  PipeTransform,
} from '../interfaces/features/pipe-transform.interface';
import { HttpErrorByCode } from '../utils/http-error-by-code.util';
import { isNil, isString, isUndefined } from '../utils/shared.utils';
import { ValidationPipe, ValidationPipeOptions } from './validation.pipe';

/**
 * 数组验证失败时的默认错误消息
 */
const VALIDATION_ERROR_MESSAGE = 'Validation failed (parsable array expected)';

/**
 * 默认的数组分隔符（逗号）
 */
const DEFAULT_ARRAY_SEPARATOR = ',';

/**
 * ParseArrayPipe 的配置选项接口
 *
 * 继承自 ValidationPipeOptions，但排除了部分属性
 *
 * @publicApi
 */
export interface ParseArrayOptions extends Omit<
  ValidationPipeOptions,
  'transform' | 'validateCustomDecorators' | 'exceptionFactory'
> {
  /**
   * 数组元素的目标类型
   * 可以是原始类型（String、Number、Boolean）或自定义类
   */
  items?: Type<unknown>;

  /**
   * 用于分割字符串的分隔符
   * @default ','
   */
  separator?: string;

  /**
   * 如果为 true，当值未提供时管道将返回 null 或 undefined
   * @default false
   */
  optional?: boolean;

  /**
   * 自定义异常工厂函数
   * 当验证失败时，该函数返回要抛出的异常对象
   * @param error - 错误消息或对象
   * @returns 异常对象
   */
  exceptionFactory?: (error: any) => any;
}

/**
 * ParseArrayPipe - 数组解析管道
 *
 * 将输入值解析为数组，支持字符串分割和数组元素类型验证。
 * 这是处理查询参数数组或请求体数组的强大工具。
 *
 * 核心特性：
 * - 自动将逗号分隔的字符串解析为数组
 * - 支持数组元素类型转换（Number、String、Boolean）
 * - 支持复杂对象类型的验证（配合 class-validator）
 * - 可配置的分隔符和错误处理
 *
 * 使用示例：
 * ```typescript
 * import { ParseArrayPipe } from '@nestjs/common';
 *
 * @Controller('products')
 * export class ProductsController {
 *   // 示例1：解析数字ID数组
 *   // GET /products?ids=1,2,3
 *   @Get()
 *   findByIds(
 *     @Query('ids', new ParseArrayPipe({ items: Number }))
 *     ids: number[],
 *   ) {
 *     // ids = [1, 2, 3]
 *     return this.productsService.findByIds(ids);
 *   }
 *
 *   // 示例2：可选的数组参数
 *   @Get('search')
 *   search(
 *     @Query('tags', new ParseArrayPipe({ items: String, optional: true }))
 *     tags?: string[],
 *   ) {
 *     return this.productsService.search(tags);
 *   }
 *
 *   // 示例3：自定义分隔符
 *   // GET /products?categories=电子|服装|食品
 *   @Get('by-category')
 *   findByCategories(
 *     @Query('categories', new ParseArrayPipe({
 *       items: String,
 *       separator: '|',
 *     }))
 *     categories: string[],
 *   ) {
 *     return this.productsService.findByCategories(categories);
 *   }
 *
 *   // 示例4：验证复杂对象数组
 *   @Post('batch')
 *   createBatch(
 *     @Body(new ParseArrayPipe({ items: CreateProductDto }))
 *     products: CreateProductDto[],
 *   ) {
 *     return this.productsService.createBatch(products);
 *   }
 *
 *   // 示例5：收集所有错误而不是第一个错误就停止
 *   @Post('validate-all')
 *   validateAll(
 *     @Body(new ParseArrayPipe({
 *       items: CreateProductDto,
 *       stopAtFirstError: false, // 收集所有验证错误
 *     }))
 *     products: CreateProductDto[],
 *   ) {
 *     return this.productsService.createBatch(products);
 *   }
 * }
 * ```
 *
 * @publicApi
 */
@Injectable()
export class ParseArrayPipe implements PipeTransform {
  /**
   * 内部使用的 ValidationPipe 实例
   * 用于验证数组元素（当 items 为复杂类型时）
   */
  protected readonly validationPipe: ValidationPipe;

  /**
   * 异常工厂函数
   */
  protected exceptionFactory: (error: string) => any;

  /**
   * 创建 ParseArrayPipe 实例
   *
   * @param options - 管道配置选项
   */
  constructor(@Optional() protected readonly options: ParseArrayOptions = {}) {
    // 创建内部的 ValidationPipe，启用转换和自定义装饰器验证
    this.validationPipe = new ValidationPipe({
      transform: true,
      validateCustomDecorators: true,
      ...options,
    });

    const { exceptionFactory, errorHttpStatusCode = HttpStatus.BAD_REQUEST } =
      options;
    this.exceptionFactory =
      exceptionFactory ||
      (error => new HttpErrorByCode[errorHttpStatusCode](error));
  }

  /**
   * 转换方法 - 管道的核心处理逻辑
   *
   * 处理流程：
   * 1. 检查空值和 optional 配置
   * 2. 将字符串分割为数组
   * 3. 对每个元素进行类型转换/验证
   *
   * @param value - 当前处理的路由参数值
   * @param metadata - 包含当前处理路由参数的元数据
   * @returns 解析后的数组
   */
  async transform(value: any, metadata: ArgumentMetadata): Promise<any> {
    // 处理空值情况
    if (!value && !this.options.optional) {
      throw this.exceptionFactory(VALIDATION_ERROR_MESSAGE);
    } else if (isNil(value) && this.options.optional) {
      return value;
    }

    // 如果不是数组，尝试从字符串解析
    if (!Array.isArray(value)) {
      if (!isString(value)) {
        throw this.exceptionFactory(VALIDATION_ERROR_MESSAGE);
      } else {
        try {
          value = value
            .trim()
            .split(this.options.separator || DEFAULT_ARRAY_SEPARATOR);
        } catch {
          throw this.exceptionFactory(VALIDATION_ERROR_MESSAGE);
        }
      }
    }

    // 如果指定了元素类型，进行类型转换和验证
    if (this.options.items) {
      const validationMetadata: ArgumentMetadata = {
        metatype: this.options.items,
        type: 'query',
      };

      const isExpectedTypePrimitive = this.isExpectedTypePrimitive();

      /**
       * 将数组元素转换为目标类型实例的内部函数
       */
      const toClassInstance = (item: any, index?: number) => {
        // 如果不是 String 类型，尝试 JSON 解析
        if (this.options.items !== String) {
          try {
            item = JSON.parse(item);
          } catch {
            // JSON 解析失败时保持原值
          }
        }
        // 原始类型使用专门的验证方法
        if (isExpectedTypePrimitive) {
          return this.validatePrimitive(item, index);
        }
        // 复杂类型使用 ValidationPipe 验证
        return this.validationPipe.transform(item, validationMetadata);
      };

      // 处理"收集所有错误"模式
      // 严格比较 false 以确保该选项默认禁用
      if (this.options.stopAtFirstError === false) {
        let errors: string[] = [];

        const targetArray = value as Array<unknown>;
        for (let i = 0; i < targetArray.length; i++) {
          try {
            targetArray[i] = await toClassInstance(targetArray[i]);
          } catch (err) {
            // 提取错误消息并添加索引前缀
            let message: string[] | string;
            if (err.getResponse) {
              const response = err.getResponse();
              if (Array.isArray(response.message)) {
                message = response.message.map(
                  (item: string) => `[${i}] ${item}`,
                );
              } else {
                message = `[${i}] ${response.message}`;
              }
            } else {
              message = err;
            }
            errors = errors.concat(message);
          }
        }
        if (errors.length > 0) {
          throw this.exceptionFactory(errors as any);
        }
        return targetArray;
      } else {
        // 默认模式：遇到第一个错误就停止
        value = await Promise.all(value.map(toClassInstance));
      }
    }
    return value;
  }

  /**
   * 检查预期类型是否为 JavaScript 原始类型
   *
   * @returns 如果 items 是 Boolean、Number 或 String，返回 true
   */
  protected isExpectedTypePrimitive(): boolean {
    return [Boolean, Number, String].includes(this.options.items as any);
  }

  /**
   * 验证并转换原始类型值
   *
   * @param originalValue - 原始输入值
   * @param index - 在数组中的索引（用于错误消息）
   * @returns 转换后的值
   * @throws 如果验证失败则抛出异常
   */
  protected validatePrimitive(originalValue: any, index?: number) {
    // 数字类型验证
    if (this.options.items === Number) {
      const value =
        originalValue !== null && originalValue !== '' ? +originalValue : NaN;
      if (isNaN(value)) {
        throw this.exceptionFactory(
          `${isUndefined(index) ? '' : `[${index}] `}item must be a number`,
        );
      }
      return value;
    }
    // 字符串类型验证
    else if (this.options.items === String) {
      if (!isString(originalValue)) {
        return `${originalValue}`;
      }
    }
    // 布尔类型验证
    else if (this.options.items === Boolean) {
      if (typeof originalValue !== 'boolean') {
        throw this.exceptionFactory(
          `${
            isUndefined(index) ? '' : `[${index}] `
          }item must be a boolean value`,
        );
      }
    }
    return originalValue;
  }
}
