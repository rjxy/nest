import { HttpStatus } from '../enums/http-status.enum';
import { HttpException, HttpExceptionOptions } from './http.exception';

/**
 * ServiceUnavailableException - 服务不可用异常 (HTTP 503)
 *
 * 表示服务器暂时无法处理请求。这可能是由于服务器过载或正在维护。
 * 通常是临时状态，服务器会在稍后恢复正常。
 *
 * ## HTTP 状态码
 * **503 Service Unavailable** - 服务暂时不可用
 *
 * ## 与其他 5xx 错误的区别
 * - **500 Internal Server Error**: 服务器内部错误（代码问题）
 * - **502 Bad Gateway**: 网关/代理从上游收到无效响应
 * - **503 Service Unavailable**: 服务暂时不可用（维护/过载）
 * - **504 Gateway Timeout**: 网关/代理等待上游响应超时
 *
 * ## 常见使用场景
 * - 服务器正在维护
 * - 服务器过载
 * - 依赖服务暂时不可用
 * - 数据库连接池耗尽
 * - 限流/熔断触发
 *
 * ## 代码示例
 *
 * ```typescript
 * import { ServiceUnavailableException, Controller, Get } from '@nestjs/common';
 *
 * @Controller('api')
 * export class ApiController {
 *   // 维护模式
 *   @Get('status')
 *   getStatus() {
 *     if (this.configService.get('MAINTENANCE_MODE') === 'true') {
 *       throw new ServiceUnavailableException('系统维护中，预计 10:00 恢复');
 *       // 响应: { "statusCode": 503, "message": "系统维护中，预计 10:00 恢复", "error": "Service Unavailable" }
 *     }
 *     return { status: 'healthy' };
 *   }
 * }
 *
 * // 限流控制
 * @Injectable()
 * export class RateLimitGuard implements CanActivate {
 *   canActivate(context: ExecutionContext): boolean {
 *     const request = context.switchToHttp().getRequest();
 *     const clientIp = request.ip;
 *
 *     if (this.rateLimiter.isLimited(clientIp)) {
 *       throw new ServiceUnavailableException({
 *         message: '请求过于频繁，请稍后重试',
 *         retryAfter: this.rateLimiter.getRetryAfter(clientIp),
 *         code: 'RATE_LIMITED'
 *       });
 *     }
 *     return true;
 *   }
 * }
 *
 * // 熔断器模式
 * @Injectable()
 * export class CircuitBreakerService {
 *   async callExternalService() {
 *     if (this.circuitBreaker.isOpen()) {
 *       throw new ServiceUnavailableException({
 *         message: '服务暂时不可用，正在恢复中',
 *         retryAfter: this.circuitBreaker.getRecoveryTime()
 *       });
 *     }
 *
 *     try {
 *       return await this.externalService.call();
 *     } catch (error) {
 *       this.circuitBreaker.recordFailure();
 *       throw new ServiceUnavailableException('外部服务暂时不可用', {
 *         cause: error
 *       });
 *     }
 *   }
 * }
 *
 * // 数据库连接问题
 * @Injectable()
 * export class DatabaseHealthCheck {
 *   async checkConnection() {
 *     try {
 *       await this.dataSource.query('SELECT 1');
 *     } catch (error) {
 *       throw new ServiceUnavailableException({
 *         message: '数据库连接暂时不可用',
 *         component: 'database'
 *       }, {
 *         cause: error
 *       });
 *     }
 *   }
 * }
 * ```
 *
 * @publicApi
 */
export class ServiceUnavailableException extends HttpException {
  /**
   * 创建一个 ServiceUnavailableException 实例
   *
   * @param objectOrError - 错误消息字符串或自定义响应对象
   * @param descriptionOrOptions - 错误描述字符串或包含 cause 和 description 的选项对象
   */
  constructor(
    objectOrError?: any,
    descriptionOrOptions: string | HttpExceptionOptions = 'Service Unavailable',
  ) {
    const { description, httpExceptionOptions } =
      HttpException.extractDescriptionAndOptionsFrom(descriptionOrOptions);

    super(
      HttpException.createBody(
        objectOrError,
        description!,
        HttpStatus.SERVICE_UNAVAILABLE,
      ),
      HttpStatus.SERVICE_UNAVAILABLE,
      httpExceptionOptions,
    );
  }
}
