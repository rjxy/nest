import { Injectable, Optional } from '../decorators/core';
import { ArgumentMetadata, HttpStatus } from '../index';
import { PipeTransform } from '../interfaces/features/pipe-transform.interface';
import {
  ErrorHttpStatusCode,
  HttpErrorByCode,
} from '../utils/http-error-by-code.util';
import { isNil } from '../utils/shared.utils';

/**
 * ParseEnumPipe 的配置选项接口
 *
 * @publicApi
 */
export interface ParseEnumPipeOptions {
  /**
   * 如果为 true，当值未提供时管道将返回 null 或 undefined
   * @default false
   */
  optional?: boolean;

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
 * ParseEnumPipe - 枚举解析管道
 *
 * 验证输入值是否为指定枚举类型的有效成员。支持字符串枚举和数字枚举。
 * 这在需要限制参数为特定值集合时非常有用。
 *
 * 核心特性：
 * - 支持 TypeScript 字符串枚举和数字枚举
 * - 验证输入值是否存在于枚举值集合中
 * - 可配置为可选参数
 *
 * 使用示例：
 * ```typescript
 * import { ParseEnumPipe } from '@nestjs/common';
 *
 * // 定义枚举
 * enum UserRole {
 *   ADMIN = 'admin',
 *   USER = 'user',
 *   GUEST = 'guest',
 * }
 *
 * enum OrderStatus {
 *   PENDING = 0,
 *   PROCESSING = 1,
 *   COMPLETED = 2,
 *   CANCELLED = 3,
 * }
 *
 * @Controller('users')
 * export class UsersController {
 *   // 示例1：基本用法 - 字符串枚举
 *   // GET /users?role=admin
 *   @Get()
 *   findByRole(
 *     @Query('role', new ParseEnumPipe(UserRole))
 *     role: UserRole,
 *   ) {
 *     // role = 'admin' (枚举值)
 *     return this.usersService.findByRole(role);
 *   }
 *
 *   // 示例2：路由参数中使用枚举
 *   // GET /users/role/admin
 *   @Get('role/:role')
 *   getUsersByRole(
 *     @Param('role', new ParseEnumPipe(UserRole))
 *     role: UserRole,
 *   ) {
 *     return this.usersService.findByRole(role);
 *   }
 *
 *   // 示例3：可选的枚举参数
 *   @Get('filter')
 *   filterUsers(
 *     @Query('role', new ParseEnumPipe(UserRole, { optional: true }))
 *     role?: UserRole,
 *   ) {
 *     return this.usersService.filter(role);
 *   }
 * }
 *
 * @Controller('orders')
 * export class OrdersController {
 *   // 示例4：数字枚举
 *   // GET /orders?status=1
 *   @Get()
 *   findByStatus(
 *     @Query('status', new ParseEnumPipe(OrderStatus))
 *     status: OrderStatus,
 *   ) {
 *     return this.ordersService.findByStatus(status);
 *   }
 *
 *   // 示例5：自定义错误消息
 *   @Post('update-status')
 *   updateStatus(
 *     @Body('status', new ParseEnumPipe(OrderStatus, {
 *       exceptionFactory: () =>
 *         new BadRequestException('无效的订单状态'),
 *     }))
 *     status: OrderStatus,
 *   ) {
 *     return this.ordersService.updateStatus(status);
 *   }
 * }
 * ```
 *
 * @typeParam T - 枚举类型
 *
 * @publicApi
 */
@Injectable()
export class ParseEnumPipe<T = any> implements PipeTransform<T> {
  /**
   * 异常工厂函数
   */
  protected exceptionFactory: (error: string) => any;

  /**
   * 创建 ParseEnumPipe 实例
   *
   * @param enumType - 用于验证输入值的枚举类型
   * @param options - 管道配置选项
   * @throws 如果未提供 enumType 参数则抛出错误
   */
  constructor(
    protected readonly enumType: T,
    @Optional() protected readonly options?: ParseEnumPipeOptions,
  ) {
    // 枚举类型是必需的参数
    if (!enumType) {
      throw new Error(
        `"ParseEnumPipe" requires "enumType" argument specified (to validate input values).`,
      );
    }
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
   * @returns 验证通过后返回原值
   * @throws 如果值不是枚举的有效成员则抛出异常
   */
  async transform(value: T, metadata: ArgumentMetadata): Promise<T> {
    // 处理可选参数的空值情况
    if (isNil(value) && this.options?.optional) {
      return value;
    }
    // 验证值是否为枚举的有效成员
    if (!this.isEnum(value)) {
      throw this.exceptionFactory(
        'Validation failed (enum string is expected)',
      );
    }
    return value;
  }

  /**
   * 检查值是否为枚举的有效成员
   *
   * @param value - 要检查的值
   * @returns 如果值存在于枚举值集合中返回 true
   */
  protected isEnum(value: T): boolean {
    // 获取枚举的所有值
    // 对于数字枚举，Object.keys 会同时返回键和值，需要通过 map 获取实际值
    const enumValues = Object.keys(this.enumType as object).map(
      item => this.enumType[item],
    );
    return enumValues.includes(value);
  }
}
