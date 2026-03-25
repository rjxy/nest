import { Injectable } from '../decorators/core/injectable.decorator';
import {
  ArgumentMetadata,
  PipeTransform,
} from '../interfaces/features/pipe-transform.interface';
import { isNil, isNumber } from '../utils/shared.utils';

/**
 * DefaultValuePipe - 默认值管道
 *
 * 当输入值为 null、undefined 或 NaN 时，返回预设的默认值。
 * 这是一个非常实用的管道，用于处理可选参数的默认值场景。
 *
 * 核心特性：
 * - 当值为 null 或 undefined 时返回默认值
 * - 当值为 NaN（数字类型）时返回默认值
 * - 其他情况返回原始值
 *
 * 使用示例：
 * ```typescript
 * import { DefaultValuePipe } from '@nestjs/common';
 *
 * @Controller('users')
 * export class UsersController {
 *   // 示例1：查询参数默认分页
 *   @Get()
 *   findAll(
 *     @Query('page', new DefaultValuePipe(1)) page: number,
 *     @Query('limit', new DefaultValuePipe(10)) limit: number,
 *   ) {
 *     // 如果没有传 page 参数，默认为 1
 *     // 如果没有传 limit 参数，默认为 10
 *     return this.usersService.findAll(page, limit);
 *   }
 *
 *   // 示例2：默认排序方向
 *   @Get('sorted')
 *   findAllSorted(
 *     @Query('order', new DefaultValuePipe('ASC')) order: 'ASC' | 'DESC',
 *   ) {
 *     return this.usersService.findAllSorted(order);
 *   }
 *
 *   // 示例3：默认数组
 *   @Get('tags')
 *   findByTags(
 *     @Query('tags', new DefaultValuePipe([])) tags: string[],
 *   ) {
 *     return this.usersService.findByTags(tags);
 *   }
 * }
 * ```
 *
 * 与其他管道组合使用：
 * ```typescript
 * // DefaultValuePipe 通常放在 ParseIntPipe 之前
 * @Get()
 * findAll(
 *   @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
 * ) {
 *   return this.service.findAll(page);
 * }
 * ```
 *
 * @typeParam T - 输入值类型
 * @typeParam R - 默认值类型
 *
 * @publicApi
 */
@Injectable()
export class DefaultValuePipe<T = any, R = any> implements PipeTransform<
  T,
  T | R
> {
  /**
   * 创建 DefaultValuePipe 实例
   *
   * @param defaultValue - 当输入值为 null、undefined 或 NaN 时返回的默认值
   */
  constructor(protected readonly defaultValue: R) {}

  /**
   * 转换方法 - 管道的核心处理逻辑
   *
   * @param value - 当前处理的参数值，可能为 undefined
   * @param _metadata - 参数元数据（本管道未使用）
   * @returns 如果值有效则返回原值，否则返回默认值
   */
  transform(value?: T, _metadata?: ArgumentMetadata): T | R {
    // 检查值是否为 null/undefined，或者是数字类型但为 NaN
    if (
      isNil(value) ||
      (isNumber(value) && isNaN(value as unknown as number))
    ) {
      return this.defaultValue;
    }
    return value;
  }
}
