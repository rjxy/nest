import { RpcExceptionFilter } from './rpc-exception-filter.interface';
import { Type } from '../type.interface';

/**
 * RPC 异常过滤器元数据接口
 *
 * 定义微服务异常过滤器的内部元数据结构。此接口主要由 NestJS 框架内部使用，
 * 用于存储和管理 RPC 异常过滤器的相关信息。
 *
 * @remarks
 * 与 HTTP 异常过滤器元数据类似，但专门用于微服务场景。
 * 当你使用 `@Catch()` 装饰器定义 RPC 异常过滤器时，框架会创建此元数据对象。
 *
 * @example
 * ```typescript
 * // 框架内部使用示例
 * // 当你定义如下的 RPC 异常过滤器时：
 * @Catch(RpcException, TimeoutException)
 * export class MicroserviceExceptionFilter implements RpcExceptionFilter {
 *   catch(exception: RpcException | TimeoutException, host: ArgumentsHost): Observable<any> {
 *     // 处理逻辑
 *   }
 * }
 *
 * // 框架内部会创建类似的元数据对象：
 * const metadata: RpcExceptionFilterMetadata = {
 *   func: MicroserviceExceptionFilter.prototype.catch,
 *   exceptionMetatypes: [RpcException, TimeoutException],
 * };
 * ```
 *
 * @example
 * ```typescript
 * // 用于自定义微服务异常处理链
 * class CustomExceptionHandler {
 *   private filters: RpcExceptionFilterMetadata[] = [];
 *
 *   register(filter: RpcExceptionFilter, exceptionTypes: Type<any>[]) {
 *     this.filters.push({
 *       func: filter.catch.bind(filter),
 *       exceptionMetatypes: exceptionTypes,
 *     });
 *   }
 *
 *   handle(exception: any, host: ArgumentsHost): Observable<any> {
 *     const filter = this.filters.find(f =>
 *       f.exceptionMetatypes.some(type => exception instanceof type)
 *     );
 *
 *     if (filter) {
 *       return filter.func(exception, host);
 *     }
 *
 *     return throwError(() => exception);
 *   }
 * }
 * ```
 *
 * @see RpcExceptionFilter - RPC 异常过滤器接口
 * @see Type - 类型接口
 * @internal 此接口主要供框架内部使用
 */
export interface RpcExceptionFilterMetadata {
  /**
   * 异常处理函数
   *
   * 引用 RPC 异常过滤器的 `catch` 方法，用于实际处理捕获的微服务异常。
   * 该函数返回 Observable，符合微服务的响应式编程模式。
   */
  func: RpcExceptionFilter['catch'];

  /**
   * 可捕获的异常类型列表
   *
   * 包含此 RPC 异常过滤器能够捕获的所有异常类（构造函数）。
   * 通常包括 RpcException 及其子类，或其他自定义的微服务异常类型。
   *
   * @example
   * ```typescript
   * // 对应 @Catch(RpcException, ValidationException)
   * exceptionMetatypes: [RpcException, ValidationException]
   * ```
   */
  exceptionMetatypes: Type<any>[];
}
