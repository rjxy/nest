import { HttpStatus } from '../enums/http-status.enum';
import { HttpException, HttpExceptionOptions } from './http.exception';

/**
 * BadGatewayException - 错误的网关异常 (HTTP 502)
 *
 * 表示服务器作为网关或代理，从上游服务器收到了无效的响应。
 * 通常发生在微服务架构中，当一个服务无法正确地从另一个服务获取响应时。
 *
 * ## HTTP 状态码
 * **502 Bad Gateway** - 网关收到无效响应
 *
 * ## 常见使用场景
 * - 上游服务返回无效响应
 * - 微服务间通信失败
 * - 反向代理后的服务故障
 * - API 网关处理失败
 * - 第三方 API 返回异常响应
 *
 * ## 代码示例
 *
 * ```typescript
 * import { BadGatewayException, Controller, Get, HttpService } from '@nestjs/common';
 *
 * @Controller('gateway')
 * export class GatewayController {
 *   constructor(private readonly httpService: HttpService) {}
 *
 *   @Get('upstream-data')
 *   async getUpstreamData() {
 *     try {
 *       const response = await this.httpService.get('http://upstream-service/api/data').toPromise();
 *       return response.data;
 *     } catch (error) {
 *       if (error.response && error.response.status >= 500) {
 *         throw new BadGatewayException('上游服务返回错误');
 *         // 响应: { "statusCode": 502, "message": "上游服务返回错误", "error": "Bad Gateway" }
 *       }
 *       throw error;
 *     }
 *   }
 * }
 *
 * // 微服务调用
 * @Injectable()
 * export class PaymentGatewayService {
 *   async processPayment(orderId: string, amount: number) {
 *     try {
 *       const result = await this.paymentClient.send('process_payment', { orderId, amount });
 *       return result;
 *     } catch (error) {
 *       this.logger.error('支付服务响应异常', error);
 *       throw new BadGatewayException({
 *         message: '支付服务暂时不可用',
 *         code: 'PAYMENT_GATEWAY_ERROR',
 *         retryAfter: 30
 *       }, {
 *         cause: error
 *       });
 *     }
 *   }
 * }
 *
 * // API 网关聚合
 * @Injectable()
 * export class AggregationService {
 *   async aggregateData() {
 *     const results = await Promise.allSettled([
 *       this.userService.getUsers(),
 *       this.orderService.getOrders(),
 *       this.productService.getProducts()
 *     ]);
 *
 *     const failedServices = results
 *       .filter(r => r.status === 'rejected')
 *       .map((r, i) => ['users', 'orders', 'products'][i]);
 *
 *     if (failedServices.length === results.length) {
 *       throw new BadGatewayException({
 *         message: '所有上游服务均不可用',
 *         failedServices
 *       });
 *     }
 *
 *     return this.combineResults(results);
 *   }
 * }
 * ```
 *
 * @publicApi
 */
export class BadGatewayException extends HttpException {
  /**
   * 创建一个 BadGatewayException 实例
   *
   * @param objectOrError - 错误消息字符串或自定义响应对象
   * @param descriptionOrOptions - 错误描述字符串或包含 cause 和 description 的选项对象
   */
  constructor(
    objectOrError?: any,
    descriptionOrOptions: string | HttpExceptionOptions = 'Bad Gateway',
  ) {
    const { description, httpExceptionOptions } =
      HttpException.extractDescriptionAndOptionsFrom(descriptionOrOptions);

    super(
      HttpException.createBody(
        objectOrError,
        description!,
        HttpStatus.BAD_GATEWAY,
      ),
      HttpStatus.BAD_GATEWAY,
      httpExceptionOptions,
    );
  }
}
