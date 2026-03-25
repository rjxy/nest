import { HttpStatus } from '../enums/http-status.enum';
import { HttpException, HttpExceptionOptions } from './http.exception';

/**
 * PreconditionFailedException - 前置条件失败异常 (HTTP 412)
 *
 * 表示请求头中指定的一个或多个前置条件在服务器端评估为 false。
 * 通常用于条件请求中，确保只有在特定条件满足时才执行操作。
 *
 * ## HTTP 状态码
 * **412 Precondition Failed** - 请求头中的前置条件不满足
 *
 * ## 常见使用场景
 * - If-Match 头的 ETag 不匹配
 * - If-Unmodified-Since 条件不满足
 * - 条件更新操作的版本检查失败
 * - 业务前置条件不满足
 *
 * ## 代码示例
 *
 * ```typescript
 * import { PreconditionFailedException, Controller, Put, Headers, Body, Param } from '@nestjs/common';
 *
 * @Controller('resources')
 * export class ResourcesController {
 *   // 基于 ETag 的条件更新
 *   @Put(':id')
 *   async update(
 *     @Param('id') id: string,
 *     @Headers('if-match') ifMatch: string,
 *     @Body() updateDto: UpdateDto
 *   ) {
 *     const resource = await this.resourceService.findById(id);
 *
 *     if (ifMatch && resource.etag !== ifMatch) {
 *       throw new PreconditionFailedException('ETag 不匹配，资源已被修改');
 *       // 响应: { "statusCode": 412, "message": "ETag 不匹配，资源已被修改", "error": "Precondition Failed" }
 *     }
 *
 *     return this.resourceService.update(id, updateDto);
 *   }
 * }
 *
 * // 业务前置条件检查
 * @Injectable()
 * export class PaymentService {
 *   async processPayment(orderId: string) {
 *     const order = await this.orderService.findById(orderId);
 *
 *     // 检查订单状态前置条件
 *     if (order.status !== 'pending') {
 *       throw new PreconditionFailedException({
 *         message: '订单状态不允许支付',
 *         currentStatus: order.status,
 *         requiredStatus: 'pending'
 *       });
 *     }
 *
 *     // 检查库存前置条件
 *     const hasStock = await this.inventoryService.checkStock(order.items);
 *     if (!hasStock) {
 *       throw new PreconditionFailedException('部分商品库存不足');
 *     }
 *
 *     return this.executePayment(order);
 *   }
 * }
 *
 * // 条件删除
 * @Delete(':id')
 * async delete(
 *   @Param('id') id: string,
 *   @Headers('if-unmodified-since') ifUnmodifiedSince: string
 * ) {
 *   const resource = await this.findById(id);
 *   const conditionDate = new Date(ifUnmodifiedSince);
 *
 *   if (resource.updatedAt > conditionDate) {
 *     throw new PreconditionFailedException('资源在指定时间后被修改过');
 *   }
 *
 *   return this.delete(id);
 * }
 * ```
 *
 * @publicApi
 */
export class PreconditionFailedException extends HttpException {
  /**
   * 创建一个 PreconditionFailedException 实例
   *
   * @param objectOrError - 错误消息字符串或自定义响应对象
   * @param descriptionOrOptions - 错误描述字符串或包含 cause 和 description 的选项对象
   */
  constructor(
    objectOrError?: any,
    descriptionOrOptions: string | HttpExceptionOptions = 'Precondition Failed',
  ) {
    const { description, httpExceptionOptions } =
      HttpException.extractDescriptionAndOptionsFrom(descriptionOrOptions);

    super(
      HttpException.createBody(
        objectOrError,
        description!,
        HttpStatus.PRECONDITION_FAILED,
      ),
      HttpStatus.PRECONDITION_FAILED,
      httpExceptionOptions,
    );
  }
}
