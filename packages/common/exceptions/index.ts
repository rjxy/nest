/**
 * NestJS HTTP 异常模块
 *
 * 本模块导出所有内置的 HTTP 异常类，用于在 NestJS 应用中处理各种 HTTP 错误场景。
 * 这些异常类遵循 HTTP 状态码规范，可以被默认的异常过滤器自动处理。
 *
 * ## 异常分类
 *
 * ### 4xx 客户端错误
 * | 异常类 | 状态码 | 说明 |
 * |--------|--------|------|
 * | BadRequestException | 400 | 请求参数错误、验证失败 |
 * | UnauthorizedException | 401 | 未认证、Token 无效 |
 * | ForbiddenException | 403 | 无权限访问 |
 * | NotFoundException | 404 | 资源不存在 |
 * | MethodNotAllowedException | 405 | HTTP 方法不支持 |
 * | NotAcceptableException | 406 | 内容协商失败 |
 * | RequestTimeoutException | 408 | 请求超时 |
 * | ConflictException | 409 | 资源冲突 |
 * | GoneException | 410 | 资源已永久删除 |
 * | PreconditionFailedException | 412 | 前置条件失败 |
 * | PayloadTooLargeException | 413 | 请求体过大 |
 * | UnsupportedMediaTypeException | 415 | 不支持的媒体类型 |
 * | ImATeapotException | 418 | 我是茶壶（彩蛋） |
 * | MisdirectedException | 421 | 请求定向错误 |
 * | UnprocessableEntityException | 422 | 无法处理的实体 |
 *
 * ### 5xx 服务端错误
 * | 异常类 | 状态码 | 说明 |
 * |--------|--------|------|
 * | InternalServerErrorException | 500 | 服务器内部错误 |
 * | NotImplementedException | 501 | 功能未实现 |
 * | BadGatewayException | 502 | 网关错误 |
 * | ServiceUnavailableException | 503 | 服务不可用 |
 * | GatewayTimeoutException | 504 | 网关超时 |
 * | HttpVersionNotSupportedException | 505 | HTTP 版本不支持 |
 *
 * ## 基础类
 * - **IntrinsicException**: 最底层的内部异常基类
 * - **HttpException**: 所有 HTTP 异常的直接父类
 *
 * ## 使用示例
 *
 * ```typescript
 * import {
 *   BadRequestException,
 *   NotFoundException,
 *   UnauthorizedException,
 *   HttpException,
 *   HttpStatus
 * } from '@nestjs/common';
 *
 * // 使用内置异常
 * throw new NotFoundException('用户不存在');
 *
 * // 使用自定义消息
 * throw new BadRequestException(['字段1无效', '字段2缺失']);
 *
 * // 使用自定义响应体
 * throw new UnauthorizedException({
 *   statusCode: 401,
 *   code: 'TOKEN_EXPIRED',
 *   message: '登录已过期'
 * });
 *
 * // 直接使用 HttpException 自定义状态码
 * throw new HttpException('自定义错误', HttpStatus.PAYMENT_REQUIRED);
 * ```
 *
 * @module exceptions
 */

export * from './bad-gateway.exception';
export * from './bad-request.exception';
export * from './conflict.exception';
export * from './forbidden.exception';
export * from './gateway-timeout.exception';
export * from './gone.exception';
export * from './http-version-not-supported.exception';
export * from './http.exception';
export * from './im-a-teapot.exception';
export * from './internal-server-error.exception';
export * from './intrinsic.exception';
export * from './method-not-allowed.exception';
export * from './misdirected.exception';
export * from './not-acceptable.exception';
export * from './not-found.exception';
export * from './not-implemented.exception';
export * from './payload-too-large.exception';
export * from './precondition-failed.exception';
export * from './request-timeout.exception';
export * from './service-unavailable.exception';
export * from './unauthorized.exception';
export * from './unprocessable-entity.exception';
export * from './unsupported-media-type.exception';
