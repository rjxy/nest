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
 * ParseIntPipe 的配置选项接口
 *
 * @publicApi
 */
export interface ParseIntPipeOptions {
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
 * ParseIntPipe - 整数解析管道
 *
 * 将字符串解析为整数。这是最常用的管道之一，特别是在处理
 * 路由参数（如 ID）时。只接受纯整数字符串，不接受小数。
 *
 * 核心特性：
 * - 使用正则表达式 /^-?\d+$/ 严格验证整数格式
 * - 使用 parseInt(value, 10) 转换（十进制）
 * - 支持负数（如 "-123"）
 * - 不接受小数（"3.14" 会验证失败）
 *
 * 使用示例：
 * ```typescript
 * import { ParseIntPipe } from '@nestjs/common';
 *
 * @Controller('users')
 * export class UsersController {
 *   // 示例1：最常见用法 - 路由参数 ID
 *   // GET /users/123
 *   @Get(':id')
 *   findOne(@Param('id', ParseIntPipe) id: number) {
 *     // id = 123 (number 类型)
 *     return this.usersService.findOne(id);
 *   }
 *
 *   // 示例2：查询参数分页
 *   // GET /users?page=1&limit=10
 *   @Get()
 *   findAll(
 *     @Query('page', ParseIntPipe) page: number,
 *     @Query('limit', ParseIntPipe) limit: number,
 *   ) {
 *     return this.usersService.findAll(page, limit);
 *   }
 *
 *   // 示例3：可选的整数参数
 *   @Get('filter')
 *   filterUsers(
 *     @Query('minAge', new ParseIntPipe({ optional: true }))
 *     minAge?: number,
 *   ) {
 *     return this.usersService.filter(minAge);
 *   }
 *
 *   // 示例4：自定义错误状态码
 *   @Delete(':id')
 *   remove(
 *     @Param('id', new ParseIntPipe({
 *       errorHttpStatusCode: HttpStatus.NOT_ACCEPTABLE,
 *     }))
 *     id: number,
 *   ) {
 *     return this.usersService.remove(id);
 *   }
 *
 *   // 示例5：自定义错误消息
 *   @Get('by-age/:age')
 *   findByAge(
 *     @Param('age', new ParseIntPipe({
 *       exceptionFactory: () =>
 *         new BadRequestException('年龄必须是有效的整数'),
 *     }))
 *     age: number,
 *   ) {
 *     return this.usersService.findByAge(age);
 *   }
 * }
 *
 * // 示例6：结合 DefaultValuePipe 使用
 * @Get('paginated')
 * findPaginated(
 *   @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
 *   @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit: number,
 * ) {
 *   return this.usersService.findPaginated(page, limit);
 * }
 * ```
 *
 * @publicApi
 */
@Injectable()
export class ParseIntPipe implements PipeTransform<string> {
  /**
   * 异常工厂函数
   */
  protected exceptionFactory: (error: string) => any;

  /**
   * 创建 ParseIntPipe 实例
   *
   * @param options - 管道配置选项
   */
  constructor(@Optional() protected readonly options?: ParseIntPipeOptions) {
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
   * @returns 解析后的整数
   * @throws 如果值不是有效的整数字符串则抛出异常
   */
  async transform(value: string, metadata: ArgumentMetadata): Promise<number> {
    // 处理可选参数的空值情况
    if (isNil(value) && this.options?.optional) {
      return value;
    }
    // 验证是否为有效的整数格式
    if (!this.isNumeric(value)) {
      throw this.exceptionFactory(
        'Validation failed (numeric string is expected)',
      );
    }
    // 使用十进制解析为整数
    return parseInt(value, 10);
  }

  /**
   * 检查值是否为有效的整数字符串
   *
   * @param value - 当前处理的路由参数值
   * @returns 如果值是有效的整数字符串返回 true
   */
  protected isNumeric(value: string): boolean {
    return (
      // 类型必须是 string 或 number
      ['string', 'number'].includes(typeof value) &&
      // 使用正则验证：可选的负号 + 一个或多个数字
      /^-?\d+$/.test(value) &&
      // 值必须是有限数（不是 Infinity）
      isFinite(value as any)
    );
  }
}
