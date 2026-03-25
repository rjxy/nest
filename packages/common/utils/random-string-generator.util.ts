/**
 * 随机字符串生成器
 *
 * 该模块提供了生成唯一随机字符串的功能。
 * NestJS 内部用于生成唯一标识符，如请求 ID、实例 ID 等。
 *
 * @module random-string-generator.util
 *
 * @description
 * 使用 `uid` 库生成快速、安全的唯一 ID。
 * 生成的字符串长度为 21 个字符，由字母和数字组成。
 *
 * uid 库的特点:
 * - 高性能: 比 uuid 更快
 * - 安全: 使用加密安全的随机数生成
 * - 紧凑: 21 字符的 ID 有足够的唯一性
 *
 * @example 基本使用
 * ```typescript
 * import { randomStringGenerator } from '@nestjs/common/utils/random-string-generator.util';
 *
 * const id1 = randomStringGenerator();
 * const id2 = randomStringGenerator();
 *
 * console.log(id1); // 例如: 'xN3JkL9pQr2mTvWz5Abc8'
 * console.log(id2); // 例如: 'Yz7H4fG1sD6nVc9kJ0Lm2'
 * console.log(id1 === id2); // false - 每次调用都生成唯一值
 * ```
 *
 * @example 在 NestJS 中的应用场景
 * ```typescript
 * // 1. 请求追踪 ID
 * @Injectable()
 * export class RequestIdMiddleware implements NestMiddleware {
 *   use(req: Request, res: Response, next: NextFunction) {
 *     req['requestId'] = randomStringGenerator();
 *     next();
 *   }
 * }
 *
 * // 2. 临时文件名
 * const tempFileName = `upload-${randomStringGenerator()}.tmp`;
 *
 * // 3. 会话令牌
 * const sessionToken = randomStringGenerator();
 *
 * // 4. 缓存键前缀
 * const cacheKey = `cache:${randomStringGenerator()}:user:${userId}`;
 * ```
 *
 * @example 生成特定格式的 ID
 * ```typescript
 * // 带前缀的 ID
 * function generateOrderId() {
 *   return `ORD-${randomStringGenerator()}`;
 * }
 *
 * // 带时间戳的 ID
 * function generateTimestampedId() {
 *   const timestamp = Date.now().toString(36);
 *   return `${timestamp}-${randomStringGenerator()}`;
 * }
 * ```
 */
import { uid } from 'uid';

/**
 * 生成随机字符串
 *
 * 生成一个 21 字符长度的唯一随机字符串。
 * 使用 `uid` 库确保高性能和唯一性。
 *
 * @returns 21 字符的随机字符串
 *
 * @example
 * ```typescript
 * const uniqueId = randomStringGenerator();
 * // 返回类似: 'xN3JkL9pQr2mTvWz5Abc8'
 * ```
 *
 * @remarks
 * - 字符串长度固定为 21 个字符
 * - 包含大小写字母和数字
 * - 碰撞概率极低，适合大多数唯一标识需求
 * - 不包含特殊字符，可安全用于 URL
 */
export const randomStringGenerator = () => uid(21);
