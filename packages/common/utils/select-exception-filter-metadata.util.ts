/**
 * 异常过滤器元数据选择器
 *
 * 该模块提供了从异常过滤器列表中选择最匹配的过滤器的功能。
 * 在 NestJS 的异常处理管道中，可能存在多个异常过滤器，
 * 此工具函数根据异常类型找到最合适的处理器。
 *
 * @module select-exception-filter-metadata.util
 *
 * @description
 * 异常过滤器选择逻辑:
 * 1. 遍历所有注册的异常过滤器
 * 2. 对于每个过滤器，检查其处理的异常类型列表
 * 3. 如果异常类型列表为空，表示这是一个"捕获所有"的过滤器
 * 4. 如果异常是过滤器处理类型的实例，则匹配成功
 * 5. 返回第一个匹配的过滤器
 *
 * @example 异常过滤器的工作流程
 * ```typescript
 * // 定义针对特定异常的过滤器
 * @Catch(HttpException)
 * export class HttpExceptionFilter implements ExceptionFilter {
 *   catch(exception: HttpException, host: ArgumentsHost) {
 *     // 只处理 HttpException 及其子类
 *   }
 * }
 *
 * @Catch(DatabaseException)
 * export class DatabaseExceptionFilter implements ExceptionFilter {
 *   catch(exception: DatabaseException, host: ArgumentsHost) {
 *     // 只处理数据库相关异常
 *   }
 * }
 *
 * // 定义捕获所有异常的过滤器
 * @Catch()
 * export class AllExceptionsFilter implements ExceptionFilter {
 *   catch(exception: unknown, host: ArgumentsHost) {
 *     // 处理所有未被其他过滤器捕获的异常
 *   }
 * }
 *
 * // NestJS 内部使用 selectExceptionFilterMetadata 来选择正确的过滤器
 * ```
 *
 * @example 过滤器选择示例
 * ```typescript
 * import { selectExceptionFilterMetadata } from '@nestjs/common/utils/select-exception-filter-metadata.util';
 *
 * const filters: ExceptionFilterMetadata[] = [
 *   { func: httpFilter, exceptionMetatypes: [HttpException] },
 *   { func: dbFilter, exceptionMetatypes: [DatabaseException] },
 *   { func: allFilter, exceptionMetatypes: [] }, // 捕获所有
 * ];
 *
 * // 对于 HttpException
 * const selected = selectExceptionFilterMetadata(filters, new HttpException('error', 400));
 * // 返回 httpFilter 的元数据
 *
 * // 对于 DatabaseException
 * const selected2 = selectExceptionFilterMetadata(filters, new DatabaseException());
 * // 返回 dbFilter 的元数据
 *
 * // 对于其他异常
 * const selected3 = selectExceptionFilterMetadata(filters, new Error('unknown'));
 * // 返回 allFilter 的元数据（因为它捕获所有）
 * ```
 */
import { ExceptionFilterMetadata } from '../interfaces/exceptions';

/**
 * 选择匹配的异常过滤器元数据
 *
 * 从异常过滤器列表中找到第一个能处理给定异常的过滤器。
 * 匹配规则:
 * - 如果过滤器的 exceptionMetatypes 为空数组，表示它可以处理任何异常
 * - 如果异常是过滤器 exceptionMetatypes 中任意类型的实例，则匹配
 *
 * @template T - 异常类型
 *
 * @param filters - 异常过滤器元数据数组，按优先级排序
 * @param exception - 要匹配的异常实例
 *
 * @returns 匹配的过滤器元数据，如果没有匹配则返回 undefined
 *
 * @example 基本使用
 * ```typescript
 * const filters: ExceptionFilterMetadata[] = [
 *   {
 *     func: notFoundFilter,
 *     exceptionMetatypes: [NotFoundException]
 *   },
 *   {
 *     func: httpFilter,
 *     exceptionMetatypes: [HttpException]
 *   },
 *   {
 *     func: catchAllFilter,
 *     exceptionMetatypes: []  // 空数组 = 捕获所有
 *   }
 * ];
 *
 * // NotFoundException 会匹配 notFoundFilter
 * selectExceptionFilterMetadata(filters, new NotFoundException());
 * // 返回: { func: notFoundFilter, exceptionMetatypes: [NotFoundException] }
 *
 * // BadRequestException (HttpException 的子类) 会匹配 httpFilter
 * selectExceptionFilterMetadata(filters, new BadRequestException());
 * // 返回: { func: httpFilter, exceptionMetatypes: [HttpException] }
 *
 * // 普通 Error 会匹配 catchAllFilter
 * selectExceptionFilterMetadata(filters, new Error());
 * // 返回: { func: catchAllFilter, exceptionMetatypes: [] }
 * ```
 *
 * @example 处理继承关系
 * ```typescript
 * // 由于使用 instanceof，子类异常也能被父类过滤器捕获
 * class CustomHttpException extends HttpException {}
 *
 * const filter = selectExceptionFilterMetadata(
 *   [{ func: handler, exceptionMetatypes: [HttpException] }],
 *   new CustomHttpException('error', 400)
 * );
 * // 匹配成功，因为 CustomHttpException instanceof HttpException 为 true
 * ```
 *
 * @remarks
 * - 过滤器按数组顺序检查，第一个匹配的会被返回
 * - 更具体的过滤器应放在数组前面
 * - 空 exceptionMetatypes 的过滤器（@Catch()）应放在最后
 */
export const selectExceptionFilterMetadata = <T = any>(
  filters: ExceptionFilterMetadata[],
  exception: T,
): ExceptionFilterMetadata | undefined =>
  filters.find(
    ({ exceptionMetatypes }) =>
      // 如果 exceptionMetatypes 为空，这是一个"捕获所有"的过滤器
      !exceptionMetatypes.length ||
      // 检查异常是否是任意指定类型的实例
      exceptionMetatypes.some(
        ExceptionMetaType => exception instanceof ExceptionMetaType,
      ),
  );
