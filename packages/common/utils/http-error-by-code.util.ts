/**
 * HTTP 错误状态码映射工具
 *
 * 该模块提供了 HTTP 状态码到对应异常类的映射关系。
 * 这允许根据 HTTP 状态码动态创建相应的异常实例，
 * 常用于异常处理、HTTP 代理和错误转换场景。
 *
 * @module http-error-by-code.util
 *
 * @description
 * NestJS 为每个常见的 HTTP 错误状态码都提供了内置的异常类。
 * 此映射表允许程序通过状态码查找并实例化正确的异常类。
 *
 * HTTP 状态码分类:
 * - 4xx: 客户端错误（请求有问题）
 * - 5xx: 服务器错误（服务器处理失败）
 *
 * @example 根据状态码抛出异常
 * ```typescript
 * import { HttpErrorByCode, ErrorHttpStatusCode } from '@nestjs/common/utils/http-error-by-code.util';
 * import { HttpStatus } from '@nestjs/common';
 *
 * function throwHttpError(statusCode: ErrorHttpStatusCode, message: string) {
 *   const ExceptionClass = HttpErrorByCode[statusCode];
 *   throw new ExceptionClass(message);
 * }
 *
 * // 使用
 * throwHttpError(HttpStatus.NOT_FOUND, '资源未找到');
 * throwHttpError(HttpStatus.BAD_REQUEST, '请求参数无效');
 * ```
 *
 * @example 在 HTTP 代理中转换错误
 * ```typescript
 * import { HttpErrorByCode } from '@nestjs/common/utils/http-error-by-code.util';
 * import { HttpStatus } from '@nestjs/common';
 *
 * @Injectable()
 * export class ProxyService {
 *   async forwardRequest(url: string) {
 *     const response = await fetch(url);
 *
 *     if (!response.ok) {
 *       const statusCode = response.status as ErrorHttpStatusCode;
 *       const ExceptionClass = HttpErrorByCode[statusCode];
 *
 *       if (ExceptionClass) {
 *         throw new ExceptionClass(`代理请求失败: ${response.statusText}`);
 *       }
 *
 *       // 未知状态码回退到内部服务器错误
 *       throw new HttpErrorByCode[HttpStatus.INTERNAL_SERVER_ERROR](
 *         '代理请求失败'
 *       );
 *     }
 *
 *     return response.json();
 *   }
 * }
 * ```
 *
 * @example 在异常过滤器中使用
 * ```typescript
 * import { Catch, ExceptionFilter, ArgumentsHost, HttpStatus } from '@nestjs/common';
 * import { HttpErrorByCode, ErrorHttpStatusCode } from '@nestjs/common/utils/http-error-by-code.util';
 *
 * @Catch()
 * export class AllExceptionsFilter implements ExceptionFilter {
 *   catch(exception: unknown, host: ArgumentsHost) {
 *     const ctx = host.switchToHttp();
 *     const response = ctx.getResponse();
 *
 *     // 将普通错误转换为 HTTP 异常
 *     const statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
 *     const ExceptionClass = HttpErrorByCode[statusCode];
 *     const httpException = new ExceptionClass('服务器内部错误');
 *
 *     response.status(statusCode).json({
 *       statusCode,
 *       message: httpException.message,
 *     });
 *   }
 * }
 * ```
 */
import { HttpStatus } from '../enums';
import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  GatewayTimeoutException,
  GoneException,
  ImATeapotException,
  InternalServerErrorException,
  MethodNotAllowedException,
  NotAcceptableException,
  NotFoundException,
  NotImplementedException,
  PayloadTooLargeException,
  PreconditionFailedException,
  RequestTimeoutException,
  ServiceUnavailableException,
  UnauthorizedException,
  UnprocessableEntityException,
  UnsupportedMediaTypeException,
} from '../exceptions';
import { Type } from '../interfaces';

/**
 * 错误 HTTP 状态码类型
 *
 * 联合类型，包含所有支持的 HTTP 错误状态码。
 * 只包含有对应异常类的状态码。
 *
 * @description
 * 4xx 客户端错误:
 * - 400 BAD_REQUEST: 请求语法错误或参数无效
 * - 401 UNAUTHORIZED: 需要身份验证
 * - 403 FORBIDDEN: 服务器拒绝请求
 * - 404 NOT_FOUND: 资源不存在
 * - 405 METHOD_NOT_ALLOWED: 请求方法不允许
 * - 406 NOT_ACCEPTABLE: 无法满足 Accept 头要求
 * - 408 REQUEST_TIMEOUT: 请求超时
 * - 409 CONFLICT: 请求冲突
 * - 410 GONE: 资源已永久删除
 * - 412 PRECONDITION_FAILED: 前置条件失败
 * - 413 PAYLOAD_TOO_LARGE: 请求体过大
 * - 415 UNSUPPORTED_MEDIA_TYPE: 不支持的媒体类型
 * - 418 I_AM_A_TEAPOT: 我是茶壶（彩蛋状态码）
 * - 422 UNPROCESSABLE_ENTITY: 无法处理的实体
 *
 * 5xx 服务器错误:
 * - 500 INTERNAL_SERVER_ERROR: 服务器内部错误
 * - 501 NOT_IMPLEMENTED: 功能未实现
 * - 502 BAD_GATEWAY: 网关错误
 * - 503 SERVICE_UNAVAILABLE: 服务不可用
 * - 504 GATEWAY_TIMEOUT: 网关超时
 */
export type ErrorHttpStatusCode =
  | HttpStatus.BAD_GATEWAY
  | HttpStatus.BAD_REQUEST
  | HttpStatus.CONFLICT
  | HttpStatus.FORBIDDEN
  | HttpStatus.GATEWAY_TIMEOUT
  | HttpStatus.GONE
  | HttpStatus.I_AM_A_TEAPOT
  | HttpStatus.INTERNAL_SERVER_ERROR
  | HttpStatus.METHOD_NOT_ALLOWED
  | HttpStatus.NOT_ACCEPTABLE
  | HttpStatus.NOT_FOUND
  | HttpStatus.NOT_IMPLEMENTED
  | HttpStatus.PAYLOAD_TOO_LARGE
  | HttpStatus.PRECONDITION_FAILED
  | HttpStatus.REQUEST_TIMEOUT
  | HttpStatus.SERVICE_UNAVAILABLE
  | HttpStatus.UNAUTHORIZED
  | HttpStatus.UNPROCESSABLE_ENTITY
  | HttpStatus.UNSUPPORTED_MEDIA_TYPE;

/**
 * HTTP 错误状态码到异常类的映射
 *
 * 通过此映射，可以根据 HTTP 状态码获取对应的异常类，
 * 然后实例化该异常类来抛出正确类型的 HTTP 错误。
 *
 * @example
 * ```typescript
 * // 获取 404 对应的异常类
 * const NotFoundClass = HttpErrorByCode[HttpStatus.NOT_FOUND];
 * // NotFoundClass = NotFoundException
 *
 * // 创建并抛出异常
 * throw new NotFoundClass('用户未找到');
 * ```
 */
export const HttpErrorByCode: Record<ErrorHttpStatusCode, Type<unknown>> = {
  /** 502 错误网关 - 上游服务器返回无效响应 */
  [HttpStatus.BAD_GATEWAY]: BadGatewayException,

  /** 400 错误请求 - 请求语法错误或参数无效 */
  [HttpStatus.BAD_REQUEST]: BadRequestException,

  /** 409 冲突 - 请求与服务器当前状态冲突 */
  [HttpStatus.CONFLICT]: ConflictException,

  /** 403 禁止访问 - 服务器理解请求但拒绝执行 */
  [HttpStatus.FORBIDDEN]: ForbiddenException,

  /** 504 网关超时 - 上游服务器响应超时 */
  [HttpStatus.GATEWAY_TIMEOUT]: GatewayTimeoutException,

  /** 410 已删除 - 资源已永久移除 */
  [HttpStatus.GONE]: GoneException,

  /** 418 我是茶壶 - RFC 2324 彩蛋状态码 */
  [HttpStatus.I_AM_A_TEAPOT]: ImATeapotException,

  /** 500 服务器内部错误 - 服务器遇到意外情况 */
  [HttpStatus.INTERNAL_SERVER_ERROR]: InternalServerErrorException,

  /** 405 方法不允许 - 请求方法不被允许 */
  [HttpStatus.METHOD_NOT_ALLOWED]: MethodNotAllowedException,

  /** 406 不可接受 - 无法满足 Accept 请求头 */
  [HttpStatus.NOT_ACCEPTABLE]: NotAcceptableException,

  /** 404 未找到 - 请求的资源不存在 */
  [HttpStatus.NOT_FOUND]: NotFoundException,

  /** 501 未实现 - 服务器不支持请求的功能 */
  [HttpStatus.NOT_IMPLEMENTED]: NotImplementedException,

  /** 413 载荷过大 - 请求体超过服务器限制 */
  [HttpStatus.PAYLOAD_TOO_LARGE]: PayloadTooLargeException,

  /** 412 前置条件失败 - 请求头中的条件不满足 */
  [HttpStatus.PRECONDITION_FAILED]: PreconditionFailedException,

  /** 408 请求超时 - 服务器等待请求超时 */
  [HttpStatus.REQUEST_TIMEOUT]: RequestTimeoutException,

  /** 503 服务不可用 - 服务器暂时无法处理请求 */
  [HttpStatus.SERVICE_UNAVAILABLE]: ServiceUnavailableException,

  /** 401 未授权 - 需要身份验证 */
  [HttpStatus.UNAUTHORIZED]: UnauthorizedException,

  /** 422 无法处理的实体 - 请求格式正确但语义错误 */
  [HttpStatus.UNPROCESSABLE_ENTITY]: UnprocessableEntityException,

  /** 415 不支持的媒体类型 - Content-Type 不被支持 */
  [HttpStatus.UNSUPPORTED_MEDIA_TYPE]: UnsupportedMediaTypeException,
};
