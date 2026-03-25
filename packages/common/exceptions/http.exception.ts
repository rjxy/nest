import {
  HttpExceptionBody,
  HttpExceptionBodyMessage,
} from '../interfaces/http/http-exception-body.interface';
import { isNumber, isObject, isString } from '../utils/shared.utils';
import { IntrinsicException } from './intrinsic.exception';

/**
 * HttpExceptionOptions - HTTP 异常配置选项接口
 *
 * 用于配置 HTTP 异常的额外选项，支持错误链和自定义描述。
 */
export interface HttpExceptionOptions {
  /** 错误的原始原因，用于错误链追踪 */
  cause?: unknown;
  /** 错误的简短描述 */
  description?: string;
}

/**
 * DescriptionAndOptions - 描述和选项组合接口
 *
 * 用于从参数中提取描述和选项的内部辅助接口。
 */
export interface DescriptionAndOptions {
  /** 错误的简短描述 */
  description?: string;
  /** HTTP 异常配置选项 */
  httpExceptionOptions?: HttpExceptionOptions;
}

/**
 * HttpException - HTTP 异常基类
 *
 * 定义 NestJS 的基础 HTTP 异常类，由默认的异常过滤器处理。
 * 这是所有内置 HTTP 异常的父类，也可以直接使用来创建自定义 HTTP 错误响应。
 *
 * ## 核心特性
 * - 继承自 IntrinsicException（最终继承自 Error）
 * - 支持自定义响应体（字符串或对象）
 * - 支持错误链（error cause）追踪
 * - 提供静态方法创建标准化的响应体
 *
 * ## 响应体结构
 * 默认的 JSON 响应体包含：
 * - `statusCode`: HTTP 状态码
 * - `message`: 错误消息
 * - `error`: 错误类型描述（可选）
 *
 * ## 代码示例
 *
 * ```typescript
 * import { HttpException, HttpStatus } from '@nestjs/common';
 *
 * // 基本用法 - 字符串消息
 * throw new HttpException('资源未找到', HttpStatus.NOT_FOUND);
 * // 响应: { "statusCode": 404, "message": "资源未找到" }
 *
 * // 自定义响应体
 * throw new HttpException({
 *   statusCode: HttpStatus.BAD_REQUEST,
 *   message: '验证失败',
 *   errors: ['邮箱格式不正确', '密码长度不足']
 * }, HttpStatus.BAD_REQUEST);
 *
 * // 使用错误链追踪原始错误
 * try {
 *   await someAsyncOperation();
 * } catch (error) {
 *   throw new HttpException('操作失败', HttpStatus.INTERNAL_SERVER_ERROR, {
 *     cause: error,
 *     description: '数据库连接失败'
 *   });
 * }
 *
 * // 在控制器中使用
 * @Controller('users')
 * export class UsersController {
 *   @Get(':id')
 *   findOne(@Param('id') id: string) {
 *     const user = this.usersService.findById(id);
 *     if (!user) {
 *       throw new HttpException('用户不存在', HttpStatus.NOT_FOUND);
 *     }
 *     return user;
 *   }
 * }
 * ```
 *
 * @publicApi
 */
export class HttpException extends IntrinsicException {
  /**
   * 异常原因 - 用于错误链追踪
   *
   * 表示导致此错误的原始错误。在捕获并重新抛出错误时使用，
   * 可以保留原始错误信息的同时提供更具体或有用的错误消息。
   *
   * @see https://nodejs.org/en/blog/release/v16.9.0/#error-cause
   */
  public cause: unknown;

  /**
   * 创建一个 HTTP 异常实例
   *
   * @param response - 响应内容，可以是字符串消息或自定义响应对象
   * @param status - HTTP 状态码，建议使用 HttpStatus 枚举
   * @param options - 可选配置，包含 cause（原始错误）和 description（描述）
   *
   * @example
   * ```typescript
   * // 简单字符串消息
   * throw new HttpException('请求参数错误', HttpStatus.BAD_REQUEST);
   *
   * // 自定义响应对象
   * throw new HttpException(
   *   { code: 'INVALID_TOKEN', message: '令牌已过期' },
   *   HttpStatus.UNAUTHORIZED
   * );
   *
   * // 带错误链
   * throw new HttpException('服务暂时不可用', HttpStatus.SERVICE_UNAVAILABLE, {
   *   cause: originalError,
   *   description: '第三方服务响应超时'
   * });
   * ```
   */
  constructor(
    private readonly response: string | Record<string, any>,
    private readonly status: number,
    private readonly options?: HttpExceptionOptions,
  ) {
    super();
    this.initMessage();
    this.initName();
    this.initCause();
  }

  /**
   * 初始化错误链支持
   *
   * 配置 Node.js 16.9.0+ 引入的错误链功能。
   *
   * @see https://nodejs.org/en/blog/release/v16.9.0/#error-cause
   * @see https://github.com/microsoft/TypeScript/issues/45167
   */
  public initCause(): void {
    if (this.options?.cause) {
      this.cause = this.options.cause;
      return;
    }
  }

  /**
   * 初始化错误消息
   *
   * 根据 response 参数类型设置 message 属性：
   * - 如果是字符串，直接使用
   * - 如果是对象且包含 message 属性，使用该属性
   * - 否则，从类名生成（如 BadRequestException -> "Bad Request Exception"）
   */
  public initMessage() {
    if (isString(this.response)) {
      this.message = this.response;
    } else if (isObject(this.response) && isString(this.response.message)) {
      this.message = this.response.message;
    } else if (this.constructor) {
      this.message =
        this.constructor.name.match(/[A-Z][a-z]+|[0-9]+/g)?.join(' ') ??
        'Error';
    }
  }

  /**
   * 初始化异常名称
   *
   * 将异常名称设置为类的构造函数名称。
   */
  public initName(): void {
    this.name = this.constructor.name;
  }

  /**
   * 获取响应内容
   *
   * @returns 响应内容，可能是字符串或对象
   *
   * @example
   * ```typescript
   * const exception = new HttpException({ message: '错误' }, 400);
   * console.log(exception.getResponse()); // { message: '错误' }
   * ```
   */
  public getResponse(): string | object {
    return this.response;
  }

  /**
   * 获取 HTTP 状态码
   *
   * @returns HTTP 状态码数字
   *
   * @example
   * ```typescript
   * const exception = new HttpException('错误', HttpStatus.BAD_REQUEST);
   * console.log(exception.getStatus()); // 400
   * ```
   */
  public getStatus(): number {
    return this.status;
  }

  /**
   * 创建标准化的响应体（重载1）
   *
   * 当第一个参数为 null 或空字符串时使用。
   *
   * @param nil - null 或空字符串
   * @param message - 错误消息
   * @param statusCode - HTTP 状态码
   * @returns 标准化的响应体对象
   */
  public static createBody(
    nil: null | '',
    message: HttpExceptionBodyMessage,
    statusCode: number,
  ): HttpExceptionBody;

  /**
   * 创建标准化的响应体（重载2）
   *
   * 使用消息和错误描述创建响应体。
   *
   * @param message - 错误消息
   * @param error - 错误类型描述
   * @param statusCode - HTTP 状态码
   * @returns 包含 message、error、statusCode 的响应体对象
   */
  public static createBody(
    message: HttpExceptionBodyMessage,
    error: string,
    statusCode: number,
  ): HttpExceptionBody;

  /**
   * 创建标准化的响应体（重载3）
   *
   * 直接使用自定义对象作为响应体。
   *
   * @param custom - 自定义响应体对象
   * @returns 原样返回的自定义对象
   */
  public static createBody<Body extends Record<string, unknown>>(
    custom: Body,
  ): Body;

  /**
   * createBody 方法的实现
   *
   * 根据传入参数类型创建相应的响应体结构。
   *
   * @example
   * ```typescript
   * // 使用消息和错误描述
   * HttpException.createBody('用户名已存在', 'Bad Request', 400);
   * // 返回: { message: '用户名已存在', error: 'Bad Request', statusCode: 400 }
   *
   * // 使用自定义对象
   * HttpException.createBody({ code: 'E001', details: '详细错误信息' });
   * // 返回: { code: 'E001', details: '详细错误信息' }
   * ```
   */
  public static createBody<Body extends Record<string, unknown>>(
    arg0: null | HttpExceptionBodyMessage | Body,
    arg1?: HttpExceptionBodyMessage | string,
    statusCode?: number,
  ): HttpExceptionBody | Body {
    if (!arg0) {
      return {
        message: arg1!,
        statusCode: statusCode!,
      };
    }

    if (isString(arg0) || Array.isArray(arg0) || isNumber(arg0)) {
      return {
        message: arg0,
        error: arg1 as string,
        statusCode: statusCode!,
      };
    }

    return arg0;
  }

  /**
   * 从描述或选项参数中提取描述字符串
   *
   * @param descriptionOrOptions - 描述字符串或 HttpExceptionOptions 对象
   * @returns 描述字符串
   *
   * @example
   * ```typescript
   * HttpException.getDescriptionFrom('参数无效'); // '参数无效'
   * HttpException.getDescriptionFrom({ description: '参数无效' }); // '参数无效'
   * ```
   */
  public static getDescriptionFrom(
    descriptionOrOptions: string | HttpExceptionOptions,
  ): string {
    return isString(descriptionOrOptions)
      ? descriptionOrOptions
      : (descriptionOrOptions?.description as string);
  }

  /**
   * 从描述或选项参数中提取 HttpExceptionOptions
   *
   * @param descriptionOrOptions - 描述字符串或 HttpExceptionOptions 对象
   * @returns HttpExceptionOptions 对象
   *
   * @example
   * ```typescript
   * HttpException.getHttpExceptionOptionsFrom('描述'); // {}
   * HttpException.getHttpExceptionOptionsFrom({ cause: error }); // { cause: error }
   * ```
   */
  public static getHttpExceptionOptionsFrom(
    descriptionOrOptions: string | HttpExceptionOptions,
  ): HttpExceptionOptions {
    return isString(descriptionOrOptions) ? {} : descriptionOrOptions;
  }

  /**
   * 从参数中同时提取描述和选项
   *
   * 这是一个工具方法，用于子类正确解析 descriptionOrOptions 参数。
   * 返回包含 description 和 httpExceptionOptions 的对象。
   *
   * @param descriptionOrOptions - 描述字符串或 HttpExceptionOptions 对象
   * @returns 包含 description 和 httpExceptionOptions 的对象
   *
   * @example
   * ```typescript
   * // 传入字符串
   * HttpException.extractDescriptionAndOptionsFrom('参数错误');
   * // 返回: { description: '参数错误', httpExceptionOptions: {} }
   *
   * // 传入选项对象
   * HttpException.extractDescriptionAndOptionsFrom({
   *   description: '参数错误',
   *   cause: originalError
   * });
   * // 返回: { description: '参数错误', httpExceptionOptions: { description: '参数错误', cause: originalError } }
   * ```
   */
  public static extractDescriptionAndOptionsFrom(
    descriptionOrOptions: string | HttpExceptionOptions,
  ): DescriptionAndOptions {
    const description = isString(descriptionOrOptions)
      ? descriptionOrOptions
      : descriptionOrOptions?.description;

    const httpExceptionOptions = isString(descriptionOrOptions)
      ? {}
      : descriptionOrOptions;

    return {
      description,
      httpExceptionOptions,
    };
  }
}
