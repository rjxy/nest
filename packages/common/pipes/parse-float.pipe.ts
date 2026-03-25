import { Injectable, Optional } from '../decorators/core';
import { ArgumentMetadata, HttpStatus } from '../index';
import { PipeTransform } from '../interfaces/features/pipe-transform.interface';
import {
  ErrorHttpStatusCode,
  HttpErrorByCode,
} from '../utils/http-error-by-code.util';
import { isNil } from '../utils/shared.utils';

/**
 * ParseFloatPipe 的配置选项接口
 *
 * @publicApi
 */
export interface ParseFloatPipeOptions {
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
 * ParseFloatPipe - 浮点数解析管道
 *
 * 将字符串解析为浮点数。适用于需要处理小数的场景，
 * 如价格、坐标、百分比等数值。
 *
 * 与 ParseIntPipe 的区别：
 * - ParseIntPipe：只接受整数，返回整数（使用 parseInt）
 * - ParseFloatPipe：接受整数和小数，返回浮点数（使用 parseFloat）
 *
 * 使用示例：
 * ```typescript
 * import { ParseFloatPipe } from '@nestjs/common';
 *
 * @Controller('products')
 * export class ProductsController {
 *   // 示例1：基本用法 - 价格参数
 *   // GET /products?maxPrice=99.99
 *   @Get()
 *   findByPrice(
 *     @Query('maxPrice', ParseFloatPipe) maxPrice: number,
 *   ) {
 *     // maxPrice = 99.99 (number 类型)
 *     return this.productsService.findByMaxPrice(maxPrice);
 *   }
 *
 *   // 示例2：可选的浮点数参数
 *   @Get('filter')
 *   filterProducts(
 *     @Query('minRating', new ParseFloatPipe({ optional: true }))
 *     minRating?: number,
 *   ) {
 *     return this.productsService.filter(minRating);
 *   }
 *
 *   // 示例3：路由参数
 *   // GET /products/coordinates/39.9042/116.4074
 *   @Get('coordinates/:lat/:lng')
 *   findNearby(
 *     @Param('lat', ParseFloatPipe) lat: number,
 *     @Param('lng', ParseFloatPipe) lng: number,
 *   ) {
 *     return this.productsService.findNearby(lat, lng);
 *   }
 *
 *   // 示例4：处理折扣百分比
 *   // POST /products/discount { "percentage": "15.5" }
 *   @Post('discount')
 *   applyDiscount(
 *     @Body('percentage', ParseFloatPipe) percentage: number,
 *   ) {
 *     return this.productsService.applyDiscount(percentage);
 *   }
 *
 *   // 示例5：自定义错误消息
 *   @Get('by-weight')
 *   findByWeight(
 *     @Query('weight', new ParseFloatPipe({
 *       exceptionFactory: () =>
 *         new BadRequestException('重量必须是有效的数字'),
 *     }))
 *     weight: number,
 *   ) {
 *     return this.productsService.findByWeight(weight);
 *   }
 * }
 * ```
 *
 * @publicApi
 */
@Injectable()
export class ParseFloatPipe implements PipeTransform<string> {
  /**
   * 异常工厂函数
   */
  protected exceptionFactory: (error: string) => any;

  /**
   * 创建 ParseFloatPipe 实例
   *
   * @param options - 管道配置选项
   */
  constructor(@Optional() protected readonly options?: ParseFloatPipeOptions) {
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
   * @returns 解析后的浮点数
   * @throws 如果值不是有效的数字字符串则抛出异常
   */
  async transform(value: string, metadata: ArgumentMetadata): Promise<number> {
    // 处理可选参数的空值情况
    if (isNil(value) && this.options?.optional) {
      return value;
    }
    // 验证是否为有效的数字
    if (!this.isNumeric(value)) {
      throw this.exceptionFactory(
        'Validation failed (numeric string is expected)',
      );
    }
    // 使用 parseFloat 转换为浮点数
    return parseFloat(value);
  }

  /**
   * 检查值是否为有效的浮点数
   *
   * @param value - 当前处理的路由参数值
   * @returns 如果值是有效的浮点数返回 true
   */
  protected isNumeric(value: string): boolean {
    return (
      // 类型必须是 string 或 number
      ['string', 'number'].includes(typeof value) &&
      // parseFloat 结果不能是 NaN
      !isNaN(parseFloat(value)) &&
      // 值必须是有限数（不是 Infinity）
      isFinite(value as any)
    );
  }
}
