/**
 * 重新抛出异常
 *
 * 一个简单的工具函数，用于重新抛出捕获的异常。
 * 主要用于在 Promise 链或需要将异常传播到上层的场景中。
 *
 * @param err - 要重新抛出的错误对象
 * @throws 始终抛出传入的错误
 *
 * @example
 * ```typescript
 * // 在 Promise 链中使用
 * someAsyncOperation()
 *   .then(processResult)
 *   .catch(rethrow);
 * // 等同于：
 * // .catch((err) => { throw err; });
 * ```
 *
 * @example
 * ```typescript
 * // 在异常过滤器中传播异常
 * @Catch()
 * class LoggingExceptionFilter implements ExceptionFilter {
 *   catch(exception: unknown, host: ArgumentsHost) {
 *     // 记录异常
 *     console.error('捕获到异常:', exception);
 *
 *     // 重新抛出让下一个过滤器处理
 *     rethrow(exception);
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 在条件处理后传播异常
 * try {
 *   await riskyOperation();
 * } catch (err) {
 *   if (shouldHandle(err)) {
 *     handleError(err);
 *   } else {
 *     // 不处理的异常重新抛出
 *     rethrow(err);
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 在异步迭代中使用
 * const results = await Promise.all(
 *   items.map(async (item) => {
 *     try {
 *       return await processItem(item);
 *     } catch (err) {
 *       logger.error(`处理 ${item.id} 失败:`, err);
 *       rethrow(err); // 确保整个 Promise.all 失败
 *     }
 *   }),
 * );
 * ```
 */
export const rethrow = (err: unknown) => {
  throw err;
};
