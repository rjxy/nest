import { Controller, Type } from '@nestjs/common/interfaces';
import { IncomingMessage } from 'http';
import { Observable } from 'rxjs';
import { CONTROLLER_ID_KEY } from '../injector/constants';
import { ContextId } from '../injector/instance-wrapper';
import { HeaderStream } from '../router/sse-stream';
import { ParamProperties } from './context-utils';

/**
 * 处理器元数据符号
 *
 * 用作处理器元数据存储的唯一键，避免与其他属性冲突。
 */
export const HANDLER_METADATA_SYMBOL = Symbol.for('handler_metadata:cache');

/**
 * 响应处理函数类型
 *
 * 可以是基本响应处理函数或 SSE 响应处理函数。
 */
export type HandleResponseFn = HandlerResponseBasicFn | HandleSseResponseFn;

/**
 * 基本响应处理函数类型
 *
 * 处理普通 HTTP 响应，将结果发送给客户端。
 *
 * @example
 * ```typescript
 * const basicHandler: HandlerResponseBasicFn = (result, res, req) => {
 *   res.status(200).json(result);
 * };
 * ```
 */
export type HandlerResponseBasicFn = <TResult, TResponse>(
  result: TResult,
  res: TResponse,
  req?: any,
) => any;

/**
 * SSE 响应处理函数类型
 *
 * 处理 Server-Sent Events（服务器推送事件）响应。
 * SSE 是一种服务器向客户端推送数据的技术，适用于实时数据流。
 *
 * @example
 * ```typescript
 * // SSE 处理器示例
 * const sseHandler: HandleSseResponseFn = (result$, res, req) => {
 *   // 设置 SSE 响应头
 *   res.setHeader('Content-Type', 'text/event-stream');
 *   res.setHeader('Cache-Control', 'no-cache');
 *   res.setHeader('Connection', 'keep-alive');
 *
 *   // 订阅 Observable 并推送数据
 *   result$.subscribe({
 *     next: (data) => res.write(`data: ${JSON.stringify(data)}\n\n`),
 *     complete: () => res.end(),
 *   });
 * };
 * ```
 */
export type HandleSseResponseFn = <
  TResult extends Observable<unknown> = any,
  TResponse extends HeaderStream = any,
  TRequest extends IncomingMessage = any,
>(
  result: TResult,
  res: TResponse,
  req: TRequest,
) => any;

/**
 * 处理器元数据接口
 *
 * 描述控制器方法处理器的完整元数据信息。
 * 这些信息在请求处理过程中用于参数解析、响应处理等。
 *
 * @example
 * ```typescript
 * const handlerMetadata: HandlerMetadata = {
 *   argsLength: 2,
 *   paramtypes: [Number, String],
 *   httpStatusCode: 200,
 *   responseHeaders: [{ name: 'X-Custom', value: 'header' }],
 *   hasCustomHeaders: true,
 *   getParamsMetadata: (moduleKey, contextId) => [...],
 *   fnHandleResponse: (result, res) => res.json(result),
 * };
 * ```
 */
export interface HandlerMetadata {
  /**
   * 方法参数数组的长度
   */
  argsLength: number;

  /**
   * 参数类型数组（TypeScript 元数据）
   */
  paramtypes: any[];

  /**
   * HTTP 状态码（通过 @HttpCode 装饰器设置）
   */
  httpStatusCode: number;

  /**
   * 响应头数组（通过 @Header 装饰器设置）
   */
  responseHeaders: any[];

  /**
   * 是否有自定义响应头
   */
  hasCustomHeaders: boolean;

  /**
   * 获取参数元数据的函数
   */
  getParamsMetadata: (
    moduleKey: string,
    contextId?: ContextId,
    inquirerId?: string,
  ) => (ParamProperties & { metatype?: any })[];

  /**
   * 响应处理函数
   */
  fnHandleResponse: HandleResponseFn;
}

/**
 * HandlerMetadataStorage（处理器元数据存储）
 *
 * 用于缓存和管理控制器方法的元数据。
 * 通过缓存避免重复解析元数据，提高性能。
 *
 * 缓存策略：
 * - 使用控制器ID + 方法名作为缓存键
 * - 首次访问时解析并存储
 * - 后续访问直接从缓存读取
 *
 * @example
 * ```typescript
 * // 创建存储实例
 * const storage = new HandlerMetadataStorage<HandlerMetadata>();
 *
 * // 存储元数据
 * storage.set(UserController, 'getUser', {
 *   argsLength: 1,
 *   paramtypes: [Number],
 *   httpStatusCode: 200,
 *   responseHeaders: [],
 *   hasCustomHeaders: false,
 *   getParamsMetadata: () => [...],
 *   fnHandleResponse: (result, res) => res.json(result),
 * });
 *
 * // 获取元数据（后续请求直接从缓存读取）
 * const metadata = storage.get(UserController, 'getUser');
 * if (metadata) {
 *   // 使用缓存的元数据
 *   console.log(metadata.httpStatusCode); // 200
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 自定义元数据类型
 * interface CustomMetadata {
 *   timeout: number;
 *   retries: number;
 * }
 *
 * const customStorage = new HandlerMetadataStorage<CustomMetadata>();
 * customStorage.set(MyController, 'myMethod', {
 *   timeout: 5000,
 *   retries: 3,
 * });
 * ```
 */
export class HandlerMetadataStorage<
  TValue = HandlerMetadata,
  TKey extends Type<unknown> = any,
> {
  /**
   * 元数据缓存 Map
   * 使用 Symbol 作为键名避免与其他属性冲突
   */
  private readonly [HANDLER_METADATA_SYMBOL] = new Map<string, TValue>();

  /**
   * 存储处理器元数据
   *
   * @param controller - 控制器类
   * @param methodName - 方法名称
   * @param metadata - 要存储的元数据
   *
   * @example
   * ```typescript
   * storage.set(UserController, 'findOne', {
   *   argsLength: 1,
   *   // ... 其他元数据
   * });
   * ```
   */
  set(controller: TKey, methodName: string, metadata: TValue) {
    const metadataKey = this.getMetadataKey(controller, methodName);
    this[HANDLER_METADATA_SYMBOL].set(metadataKey, metadata);
  }

  /**
   * 获取处理器元数据
   *
   * @param controller - 控制器类
   * @param methodName - 方法名称
   * @returns 缓存的元数据，如果不存在则返回 undefined
   *
   * @example
   * ```typescript
   * const metadata = storage.get(UserController, 'findOne');
   * if (metadata) {
   *   // 使用元数据
   * } else {
   *   // 首次访问，需要解析元数据
   * }
   * ```
   */
  get(controller: TKey, methodName: string): TValue | undefined {
    const metadataKey = this.getMetadataKey(controller, methodName);
    return this[HANDLER_METADATA_SYMBOL].get(metadataKey);
  }

  /**
   * 生成元数据缓存键
   *
   * 使用控制器ID或名称 + 方法名组合作为唯一键。
   *
   * @param controller - 控制器实例或类
   * @param methodName - 方法名称
   * @returns 缓存键字符串
   */
  private getMetadataKey(controller: Controller, methodName: string): string {
    const ctor = controller.constructor;
    // 优先使用控制器ID，否则使用类名
    const controllerKey = ctor && (ctor[CONTROLLER_ID_KEY] || ctor.name);
    return controllerKey + methodName;
  }
}
