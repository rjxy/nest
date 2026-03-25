/**
 * HTTP 相关接口模块
 *
 * @description
 * 此模块导出 NestJS 框架中与 HTTP 相关的所有接口定义。
 * 这些接口是 NestJS HTTP 层的核心类型定义，用于：
 *
 * - 定义 HTTP 异常响应结构
 * - 处理 HTTP 重定向
 * - 抽象 HTTP 服务器适配器
 * - 实现 Server-Sent Events (SSE)
 * - 处理原始请求体
 *
 * ## 导出的接口
 *
 * | 接口名 | 说明 |
 * |--------|------|
 * | `HttpExceptionBody` | HTTP 异常响应体结构 |
 * | `HttpExceptionBodyMessage` | 异常消息类型 |
 * | `HttpRedirectResponse` | 重定向响应结构 |
 * | `HttpServer` | HTTP 服务器适配器接口 |
 * | `RequestHandler` | 请求处理器类型 |
 * | `ErrorHandler` | 错误处理器类型 |
 * | `MessageEvent` | SSE 消息事件结构 |
 * | `RawBodyRequest` | 原始请求体请求类型 |
 *
 * @example
 * ```typescript
 * // 导入所需的接口
 * import {
 *   HttpExceptionBody,
 *   HttpRedirectResponse,
 *   MessageEvent,
 *   RawBodyRequest
 * } from '@nestjs/common/interfaces/http';
 *
 * // 或从 @nestjs/common 直接导入
 * import { MessageEvent } from '@nestjs/common';
 * ```
 *
 * @module
 */
export * from './http-exception-body.interface';
export * from './http-redirect-response.interface';
export * from './http-server.interface';
export * from './message-event.interface';
export * from './raw-body-request.interface';
