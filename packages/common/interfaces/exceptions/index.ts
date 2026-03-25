/**
 * 异常过滤器相关接口模块
 *
 * 此模块导出与 NestJS 异常过滤器相关的所有接口定义，包括：
 * - ExceptionFilter: HTTP 异常过滤器接口
 * - ExceptionFilterMetadata: HTTP 异常过滤器元数据
 * - RpcExceptionFilter: 微服务 RPC 异常过滤器接口
 * - RpcExceptionFilterMetadata: RPC 异常过滤器元数据
 * - WsExceptionFilter: WebSocket 异常过滤器接口
 *
 * @module exceptions
 *
 * @remarks
 * NestJS 提供了统一的异常处理机制，支持三种类型的异常过滤器：
 * - HTTP: 用于处理 REST API 请求中的异常
 * - RPC: 用于处理微服务通信中的异常
 * - WS: 用于处理 WebSocket 通信中的异常
 *
 * @example
 * ```typescript
 * import {
 *   ExceptionFilter,
 *   RpcExceptionFilter,
 *   WsExceptionFilter,
 *   Catch,
 *   ArgumentsHost,
 * } from '@nestjs/common';
 *
 * // HTTP 异常过滤器
 * @Catch(HttpException)
 * export class HttpFilter implements ExceptionFilter {
 *   catch(exception: HttpException, host: ArgumentsHost) {
 *     // 处理 HTTP 异常
 *   }
 * }
 *
 * // 微服务异常过滤器
 * @Catch(RpcException)
 * export class RpcFilter implements RpcExceptionFilter {
 *   catch(exception: RpcException, host: ArgumentsHost) {
 *     // 返回 Observable
 *   }
 * }
 *
 * // WebSocket 异常过滤器
 * @Catch(WsException)
 * export class WsFilter implements WsExceptionFilter {
 *   catch(exception: WsException, host: ArgumentsHost) {
 *     // 通过 Socket 发送错误
 *   }
 * }
 * ```
 */
export * from './exception-filter-metadata.interface';
export * from './exception-filter.interface';
export * from './rpc-exception-filter-metadata.interface';
export * from './rpc-exception-filter.interface';
export * from './ws-exception-filter.interface';
