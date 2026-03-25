import { Injectable } from '../decorators/core/injectable.decorator';
import { HttpStatus } from '../enums/http-status.enum';
import { PipeTransform } from '../interfaces/features/pipe-transform.interface';
import {
  ErrorHttpStatusCode,
  HttpErrorByCode,
} from '../utils/http-error-by-code.util';
import { isNil } from '../utils/shared.utils';

/**
 * ParseDatePipe 的配置选项接口
 */
export interface ParseDatePipeOptions {
  /**
   * 如果为 true，当值未提供时管道将返回 null 或 undefined
   * @default false
   */
  optional?: boolean;

  /**
   * 当值为空时返回的默认日期
   * 必须是一个返回 Date 对象的工厂函数
   */
  default?: () => Date;

  /**
   * 验证失败时响应的 HTTP 状态码
   */
  errorHttpStatusCode?: ErrorHttpStatusCode;

  /**
   * 自定义异常工厂函数
   * 当验证失败时，该函数返回要抛出的异常对象
   * @param error - 错误消息
   * @returns 异常对象
   */
  exceptionFactory?: (error: string) => any;
}

/**
 * ParseDatePipe - 日期解析管道
 *
 * 将字符串或数字解析为 JavaScript Date 对象。支持多种日期格式，
 * 包括 ISO 8601 字符串、时间戳等任何 Date 构造函数接受的格式。
 *
 * 支持的输入格式：
 * - ISO 8601 字符串: "2024-01-15T10:30:00Z"
 * - 日期字符串: "2024-01-15"
 * - 时间戳（毫秒）: 1705312200000
 * - 其他 Date() 构造函数支持的格式
 *
 * 使用示例：
 * ```typescript
 * import { ParseDatePipe } from '@nestjs/common';
 *
 * @Controller('events')
 * export class EventsController {
 *   // 示例1：基本用法
 *   // GET /events?date=2024-01-15
 *   @Get()
 *   findByDate(@Query('date', ParseDatePipe) date: Date) {
 *     // date 是一个 Date 对象
 *     return this.eventsService.findByDate(date);
 *   }
 *
 *   // 示例2：可选日期参数，带默认值
 *   @Get('upcoming')
 *   findUpcoming(
 *     @Query('from', new ParseDatePipe({
 *       optional: true,
 *       default: () => new Date(), // 默认为当前时间
 *     }))
 *     from: Date,
 *   ) {
 *     return this.eventsService.findUpcoming(from);
 *   }
 *
 *   // 示例3：日期范围查询
 *   @Get('range')
 *   findInRange(
 *     @Query('start', ParseDatePipe) start: Date,
 *     @Query('end', ParseDatePipe) end: Date,
 *   ) {
 *     return this.eventsService.findInRange(start, end);
 *   }
 *
 *   // 示例4：使用时间戳
 *   // GET /events/timestamp?ts=1705312200000
 *   @Get('timestamp')
 *   findByTimestamp(
 *     @Query('ts', ParseDatePipe) timestamp: Date,
 *   ) {
 *     return this.eventsService.findByDate(timestamp);
 *   }
 *
 *   // 示例5：路由参数中的日期
 *   // GET /events/2024-01-15
 *   @Get(':date')
 *   findOne(@Param('date', ParseDatePipe) date: Date) {
 *     return this.eventsService.findOne(date);
 *   }
 *
 *   // 示例6：自定义错误消息
 *   @Post()
 *   create(
 *     @Body('eventDate', new ParseDatePipe({
 *       exceptionFactory: () =>
 *         new BadRequestException('请提供有效的日期格式'),
 *     }))
 *     eventDate: Date,
 *   ) {
 *     return this.eventsService.create(eventDate);
 *   }
 * }
 * ```
 *
 * @publicApi
 */
@Injectable()
export class ParseDatePipe implements PipeTransform<
  string | number | undefined | null
> {
  /**
   * 异常工厂函数
   */
  protected exceptionFactory: (error: string) => any;

  /**
   * 创建 ParseDatePipe 实例
   *
   * @param options - 管道配置选项
   */
  constructor(private readonly options: ParseDatePipeOptions = {}) {
    const { exceptionFactory, errorHttpStatusCode = HttpStatus.BAD_REQUEST } =
      options;

    this.exceptionFactory =
      exceptionFactory ||
      (error => new HttpErrorByCode[errorHttpStatusCode](error));
  }

  /**
   * 转换方法 - 管道的核心处理逻辑
   *
   * @param value - 当前处理的路由参数值
   * @returns 解析后的 Date 对象，或 null/undefined（当 optional 为 true 且值为空时）
   * @throws 如果日期格式无效则抛出异常
   */
  transform(
    value: string | number | undefined | null,
  ): Date | null | undefined {
    // 处理可选参数的空值情况
    if (this.options.optional && isNil(value)) {
      // 如果提供了默认值工厂函数，调用它返回默认日期
      return this.options.default ? this.options.default() : value;
    }

    // 值为空但不是可选参数，抛出错误
    if (!value) {
      throw this.exceptionFactory('Validation failed (no Date provided)');
    }

    // 尝试创建 Date 对象
    const transformedValue = new Date(value);

    // 检查日期是否有效（Invalid Date 的 getTime() 返回 NaN）
    if (isNaN(transformedValue.getTime())) {
      throw this.exceptionFactory('Validation failed (invalid date format)');
    }

    return transformedValue;
  }
}
