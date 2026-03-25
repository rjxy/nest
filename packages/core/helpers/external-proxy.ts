import { ContextType } from '@nestjs/common/interfaces';
import { ExternalExceptionsHandler } from '../exceptions/external-exceptions-handler';
import { ExecutionContextHost } from '../helpers/execution-context-host';

/**
 * ExternalErrorProxy（外部错误代理）
 *
 * 为外部处理器（如微服务、WebSocket、GraphQL 等）创建错误处理代理。
 * 该代理会捕获处理器执行过程中抛出的异常，并将其交给异常过滤器处理。
 *
 * 工作原理：
 * 1. 包装目标回调函数
 * 2. 捕获执行过程中的任何异常
 * 3. 创建执行上下文并设置类型
 * 4. 将异常传递给异常处理器
 *
 * @example
 * ```typescript
 * const errorProxy = new ExternalErrorProxy();
 *
 * // 创建错误处理代理
 * const proxiedHandler = errorProxy.createProxy(
 *   originalHandler,
 *   exceptionsHandler,
 *   'rpc', // 上下文类型
 * );
 *
 * // 调用代理，异常会被异常过滤器处理
 * try {
 *   const result = await proxiedHandler(data, context);
 * } catch (error) {
 *   // 异常已被处理，这里不会到达
 * }
 * ```
 */
export class ExternalErrorProxy {
  /**
   * 创建错误处理代理
   *
   * 包装目标回调函数，使其能够通过异常过滤器处理错误。
   *
   * @param targetCallback - 要包装的目标回调函数
   * @param exceptionsHandler - 外部异常处理器
   * @param type - 上下文类型（'http'、'rpc'、'ws' 等）
   * @returns 包装后的代理函数
   *
   * @example
   * ```typescript
   * // 为 WebSocket 处理器创建错误代理
   * const errorProxy = new ExternalErrorProxy();
   *
   * const originalHandler = async (client: Socket, data: any) => {
   *   if (!data.valid) {
   *     throw new BadRequestException('无效数据');
   *   }
   *   return { success: true };
   * };
   *
   * const proxiedHandler = errorProxy.createProxy(
   *   originalHandler,
   *   wsExceptionsHandler,
   *   'ws',
   * );
   *
   * // 在 WebSocket 网关中使用
   * @SubscribeMessage('event')
   * async handleEvent(client: Socket, data: any) {
   *   return proxiedHandler(client, data);
   * }
   * ```
   *
   * @example
   * ```typescript
   * // 为 RPC 处理器创建错误代理
   * const rpcHandler = async (data: UserDto) => {
   *   const user = await this.userService.findById(data.id);
   *   if (!user) {
   *     throw new RpcException('用户不存在');
   *   }
   *   return user;
   * };
   *
   * const proxiedRpcHandler = errorProxy.createProxy(
   *   rpcHandler,
   *   rpcExceptionsHandler,
   *   'rpc',
   * );
   *
   * // 异常会被 RPC 异常过滤器处理
   * const result = await proxiedRpcHandler({ id: 123 });
   * ```
   */
  public createProxy<TContext extends string = ContextType>(
    targetCallback: (...args: any[]) => any,
    exceptionsHandler: ExternalExceptionsHandler,
    type?: TContext,
  ) {
    return async (...args: any[]) => {
      try {
        // 尝试执行目标回调
        return await targetCallback(...args);
      } catch (e) {
        // 捕获异常，创建执行上下文
        const host = new ExecutionContextHost(args);
        host.setType<TContext>(type!);
        // 将异常交给异常处理器
        return exceptionsHandler.next(e, host);
      }
    };
  }
}
