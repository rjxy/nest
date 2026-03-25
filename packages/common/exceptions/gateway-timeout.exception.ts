import { HttpStatus } from '../enums/http-status.enum';
import { HttpException, HttpExceptionOptions } from './http.exception';

/**
 * GatewayTimeoutException - 网关超时异常 (HTTP 504)
 *
 * 表示服务器作为网关或代理，在等待上游服务器响应时超时。
 * 通常发生在上游服务响应时间过长或不可达时。
 *
 * ## HTTP 状态码
 * **504 Gateway Timeout** - 网关等待上游响应超时
 *
 * ## 502 vs 504 的区别
 * - **502 Bad Gateway**: 网关收到了上游的无效响应
 * - **504 Gateway Timeout**: 网关等待上游响应超时（没有收到响应）
 *
 * ## 常见使用场景
 * - 上游服务响应时间过长
 * - 网络延迟导致超时
 * - 上游服务阻塞或死锁
 * - 负载均衡器超时
 * - 长时间运行的操作超时
 *
 * ## 代码示例
 *
 * ```typescript
 * import { GatewayTimeoutException, Controller, Get, HttpService } from '@nestjs/common';
 *
 * @Controller('proxy')
 * export class ProxyController {
 *   constructor(private readonly httpService: HttpService) {}
 *
 *   @Get('slow-service')
 *   async callSlowService() {
 *     try {
 *       const response = await this.httpService.get(
 *         'http://slow-service/api',
 *         { timeout: 5000 } // 5秒超时
 *       ).toPromise();
 *       return response.data;
 *     } catch (error) {
 *       if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
 *         throw new GatewayTimeoutException('上游服务响应超时');
 *         // 响应: { "statusCode": 504, "message": "上游服务响应超时", "error": "Gateway Timeout" }
 *       }
 *       throw error;
 *     }
 *   }
 * }
 *
 * // 微服务超时处理
 * @Injectable()
 * export class MicroserviceGateway {
 *   async queryService(pattern: string, data: any, timeout = 10000) {
 *     try {
 *       const result = await Promise.race([
 *         this.client.send(pattern, data).toPromise(),
 *         new Promise((_, reject) =>
 *           setTimeout(() => reject(new Error('Timeout')), timeout)
 *         )
 *       ]);
 *       return result;
 *     } catch (error) {
 *       if (error.message === 'Timeout') {
 *         throw new GatewayTimeoutException({
 *           message: '服务响应超时',
 *           service: pattern,
 *           timeout: `${timeout}ms`
 *         });
 *       }
 *       throw error;
 *     }
 *   }
 * }
 *
 * // 带重试逻辑的网关
 * @Injectable()
 * export class RetryableGateway {
 *   async callWithRetry(url: string, maxRetries = 3) {
 *     let lastError: Error;
 *
 *     for (let i = 0; i < maxRetries; i++) {
 *       try {
 *         return await this.httpService.get(url, { timeout: 3000 }).toPromise();
 *       } catch (error) {
 *         lastError = error;
 *         if (i < maxRetries - 1) {
 *           await this.delay(1000 * (i + 1)); // 递增延迟
 *         }
 *       }
 *     }
 *
 *     throw new GatewayTimeoutException({
 *       message: '多次重试后仍然超时',
 *       url,
 *       retries: maxRetries
 *     }, {
 *       cause: lastError
 *     });
 *   }
 * }
 *
 * // 聚合服务超时
 * @Get('aggregate')
 * async aggregateData() {
 *   const timeout = 5000;
 *   const services = ['users', 'orders', 'products'];
 *
 *   const results = await Promise.race([
 *     Promise.all(services.map(s => this.fetchService(s))),
 *     new Promise((_, reject) =>
 *       setTimeout(() => reject(new Error('Aggregate timeout')), timeout)
 *     )
 *   ]).catch(error => {
 *     throw new GatewayTimeoutException({
 *       message: '聚合请求超时',
 *       timeout: `${timeout}ms`,
 *       services
 *     }, { cause: error });
 *   });
 *
 *   return results;
 * }
 * ```
 *
 * @publicApi
 */
export class GatewayTimeoutException extends HttpException {
  /**
   * 创建一个 GatewayTimeoutException 实例
   *
   * @param objectOrError - 错误消息字符串或自定义响应对象
   * @param descriptionOrOptions - 错误描述字符串或包含 cause 和 description 的选项对象
   */
  constructor(
    objectOrError?: any,
    descriptionOrOptions: string | HttpExceptionOptions = 'Gateway Timeout',
  ) {
    const { description, httpExceptionOptions } =
      HttpException.extractDescriptionAndOptionsFrom(descriptionOrOptions);

    super(
      HttpException.createBody(
        objectOrError,
        description!,
        HttpStatus.GATEWAY_TIMEOUT,
      ),
      HttpStatus.GATEWAY_TIMEOUT,
      httpExceptionOptions,
    );
  }
}
