import { Injectable } from '../decorators/core/injectable.decorator';
import { Optional } from '../decorators/core/optional.decorator';
import { HttpStatus } from '../enums/http-status.enum';
import {
  ArgumentMetadata,
  PipeTransform,
} from '../interfaces/features/pipe-transform.interface';
import {
  ErrorHttpStatusCode,
  HttpErrorByCode,
} from '../utils/http-error-by-code.util';
import { isNil } from '../utils/shared.utils';

/**
 * ParseBoolPipe 的配置选项接口
 *
 * @publicApi
 */
export interface ParseBoolPipeOptions {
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

  /**
   * 如果为 true，当值未提供时管道将返回 null 或 undefined
   * @default false
   */
  optional?: boolean;
}

/**
 * ParseBoolPipe - 布尔值解析管道
 *
 * 将字符串或布尔值解析为布尔类型。只接受严格的 true/false 值，
 * 不接受 1/0、yes/no 等变体。
 *
 * 有效输入：
 * - 布尔值 true 或 字符串 "true" → 返回 true
 * - 布尔值 false 或 字符串 "false" → 返回 false
 * - 其他任何值 → 抛出 BadRequestException
 *
 * 使用示例：
 * ```typescript
 * import { ParseBoolPipe } from '@nestjs/common';
 *
 * @Controller('settings')
 * export class SettingsController {
 *   // 示例1：基本用法
 *   // GET /settings?active=true
 *   @Get()
 *   getSettings(@Query('active', ParseBoolPipe) active: boolean) {
 *     // active = true (布尔值)
 *     return this.settingsService.getByStatus(active);
 *   }
 *
 *   // 示例2：可选的布尔参数
 *   @Get('filter')
 *   filterSettings(
 *     @Query('enabled', new ParseBoolPipe({ optional: true }))
 *     enabled?: boolean,
 *   ) {
 *     // 如果没传 enabled 参数，返回 undefined
 *     return this.settingsService.filter(enabled);
 *   }
 *
 *   // 示例3：自定义错误状态码
 *   @Post('toggle')
 *   toggleFeature(
 *     @Body('enabled', new ParseBoolPipe({
 *       errorHttpStatusCode: HttpStatus.UNPROCESSABLE_ENTITY,
 *     }))
 *     enabled: boolean,
 *   ) {
 *     return this.settingsService.toggleFeature(enabled);
 *   }
 *
 *   // 示例4：自定义错误消息
 *   @Post('notification')
 *   updateNotification(
 *     @Body('enabled', new ParseBoolPipe({
 *       exceptionFactory: (error) =>
 *         new BadRequestException('请提供有效的布尔值（true 或 false）'),
 *     }))
 *     enabled: boolean,
 *   ) {
 *     return this.settingsService.updateNotification(enabled);
 *   }
 * }
 * ```
 *
 * @publicApi
 */
@Injectable()
export class ParseBoolPipe implements PipeTransform<
  string | boolean,
  Promise<boolean>
> {
  /**
   * 异常工厂函数
   */
  protected exceptionFactory: (error: string) => any;

  /**
   * 创建 ParseBoolPipe 实例
   *
   * @param options - 管道配置选项
   */
  constructor(@Optional() protected readonly options?: ParseBoolPipeOptions) {
    options = options || {};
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
   * @param metadata - 包含当前处理路由参数的元数据
   * @returns 解析后的布尔值
   * @throws 如果值不是有效的布尔字符串则抛出异常
   */
  async transform(
    value: string | boolean,
    metadata: ArgumentMetadata,
  ): Promise<boolean> {
    // 处理可选参数的空值情况
    if (isNil(value) && this.options?.optional) {
      return value;
    }
    // 检查是否为 true
    if (this.isTrue(value)) {
      return true;
    }
    // 检查是否为 false
    if (this.isFalse(value)) {
      return false;
    }
    // 既不是 true 也不是 false，抛出验证错误
    throw this.exceptionFactory(
      'Validation failed (boolean string is expected)',
    );
  }

  /**
   * 判断值是否表示"真"
   *
   * @param value - 当前处理的路由参数值
   * @returns 如果值为布尔 true 或字符串 "true"，返回 true
   */
  protected isTrue(value: string | boolean): boolean {
    return value === true || value === 'true';
  }

  /**
   * 判断值是否表示"假"
   *
   * @param value - 当前处理的路由参数值
   * @returns 如果值为布尔 false 或字符串 "false"，返回 true
   */
  protected isFalse(value: string | boolean): boolean {
    return value === false || value === 'false';
  }
}
