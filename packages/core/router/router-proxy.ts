/**
 * 路由代理
 *
 * 本文件实现了路由代理类，负责包装路由处理函数，
 * 添加异常捕获和处理逻辑。
 *
 * @module router/router-proxy
 *
 * 主要功能：
 * 1. 包装路由处理回调，捕获异步异常
 * 2. 将异常传递给异常处理器
 * 3. 支持普通路由和异常层路由的代理
 */

import { ExceptionsHandler } from '../exceptions/exceptions-handler';
import { ExecutionContextHost } from '../helpers/execution-context-host';

/**
 * 路由代理回调类型
 *
 * 定义路由处理函数的标准签名。
 *
 * @typeParam TRequest - 请求对象类型
 * @typeParam TResponse - 响应对象类型
 */
export type RouterProxyCallback = <TRequest, TResponse>(
  req: TRequest,
  res: TResponse,
  next: () => void,
) => void | Promise<void>;

/**
 * 路由代理类
 *
 * 创建路由处理函数的代理，添加异常捕获和处理逻辑。
 *
 * @class RouterProxy
 */
export class RouterProxy {
  /**
   * 创建路由代理
   *
   * 包装目标回调函数，捕获执行过程中的异常并传递给异常处理器。
   *
   * @param targetCallback - 目标路由处理回调
   * @param exceptionsHandler - 异常处理器
   * @returns 代理后的路由处理函数
   *
   * @example
   * ```typescript
   * const proxy = new RouterProxy();
   * const handler = proxy.createProxy(
   *   async (req, res) => {
   *     const result = await service.getData();
   *     res.json(result);
   *   },
   *   exceptionsHandler
   * );
   *
   * // handler 会自动捕获 service.getData() 抛出的异常
   * // 并传递给 exceptionsHandler 处理
   * ```
   */
  public createProxy(
    targetCallback: RouterProxyCallback,
    exceptionsHandler: ExceptionsHandler,
  ) {
    return async <TRequest, TResponse>(
      req: TRequest,
      res: TResponse,
      next: () => void,
    ) => {
      try {
        /**
         * 执行目标回调
         */
        await targetCallback(req, res, next);
      } catch (e) {
        /**
         * 捕获异常并传递给异常处理器
         */
        const host = new ExecutionContextHost([req, res, next]);
        exceptionsHandler.next(e, host);
        return res;
      }
    };
  }

  /**
   * 创建异常层代理
   *
   * 为异常处理中间件创建代理。异常层回调接收额外的 error 参数。
   * 用于 Express 的错误处理中间件场景。
   *
   * @param targetCallback - 异常处理回调
   * @param exceptionsHandler - 异常处理器
   * @returns 代理后的异常处理函数
   *
   * @example
   * ```typescript
   * // Express 错误处理中间件
   * const errorHandler = proxy.createExceptionLayerProxy(
   *   (err, req, res, next) => {
   *     // 处理错误
   *     throw transformError(err);
   *   },
   *   exceptionsHandler
   * );
   *
   * // 注册到 Express
   * app.use(errorHandler);
   * ```
   */
  public createExceptionLayerProxy(
    targetCallback: <TError, TRequest, TResponse>(
      err: TError,
      req: TRequest,
      res: TResponse,
      next: () => void,
    ) => void | Promise<void>,
    exceptionsHandler: ExceptionsHandler,
  ) {
    return async <TError, TRequest, TResponse>(
      err: TError,
      req: TRequest,
      res: TResponse,
      next: () => void,
    ) => {
      try {
        /**
         * 执行异常处理回调
         */
        await targetCallback(err, req, res, next);
      } catch (e) {
        /**
         * 捕获处理过程中的异常
         */
        const host = new ExecutionContextHost([req, res, next]);
        exceptionsHandler.next(e, host);
        return res;
      }
    };
  }
}
