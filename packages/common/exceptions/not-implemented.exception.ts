import { HttpStatus } from '../enums/http-status.enum';
import { HttpException, HttpExceptionOptions } from './http.exception';

/**
 * NotImplementedException - 未实现异常 (HTTP 501)
 *
 * 表示服务器不支持完成请求所需的功能。当服务器无法识别请求方法，
 * 或者功能尚未实现时使用此异常。
 *
 * ## HTTP 状态码
 * **501 Not Implemented** - 服务器不支持请求的功能
 *
 * ## 501 vs 405 的区别
 * - **405 Method Not Allowed**: 服务器认识该方法，但目标资源不支持
 * - **501 Not Implemented**: 服务器根本不支持该方法
 *
 * ## 常见使用场景
 * - 功能正在开发中
 * - API 方法预留但尚未实现
 * - 服务器不支持的 HTTP 方法
 * - 计划中但未完成的功能
 *
 * ## 代码示例
 *
 * ```typescript
 * import { NotImplementedException, Controller, Post, Get } from '@nestjs/common';
 *
 * @Controller('features')
 * export class FeaturesController {
 *   // 功能正在开发中
 *   @Post('export')
 *   exportData() {
 *     throw new NotImplementedException('导出功能正在开发中，敬请期待');
 *     // 响应: { "statusCode": 501, "message": "导出功能正在开发中，敬请期待", "error": "Not Implemented" }
 *   }
 *
 *   // 预留的 API 接口
 *   @Get('analytics')
 *   getAnalytics() {
 *     throw new NotImplementedException({
 *       message: '数据分析功能即将上线',
 *       expectedRelease: '2024-Q2'
 *     });
 *   }
 * }
 *
 * // 抽象方法未实现
 * abstract class BasePaymentService {
 *   abstract processPayment(amount: number): Promise<PaymentResult>;
 *
 *   refund(transactionId: string): Promise<RefundResult> {
 *     throw new NotImplementedException('退款功能需要在子类中实现');
 *   }
 * }
 *
 * // 策略模式中的默认实现
 * @Injectable()
 * export class DefaultStorageStrategy implements StorageStrategy {
 *   upload(file: File): Promise<string> {
 *     throw new NotImplementedException('请配置具体的存储策略');
 *   }
 * }
 *
 * // 版本兼容
 * @Controller('api/v2')
 * export class ApiV2Controller {
 *   @Get('legacy-feature')
 *   legacyFeature() {
 *     throw new NotImplementedException({
 *       message: '此功能在 v2 API 中不再支持',
 *       suggestion: '请使用 /api/v2/new-feature 替代',
 *       deprecatedIn: 'v2.0.0'
 *     });
 *   }
 * }
 * ```
 *
 * @publicApi
 */
export class NotImplementedException extends HttpException {
  /**
   * 创建一个 NotImplementedException 实例
   *
   * @param objectOrError - 错误消息字符串或自定义响应对象
   * @param descriptionOrOptions - 错误描述字符串或包含 cause 和 description 的选项对象
   */
  constructor(
    objectOrError?: any,
    descriptionOrOptions: string | HttpExceptionOptions = 'Not Implemented',
  ) {
    const { description, httpExceptionOptions } =
      HttpException.extractDescriptionAndOptionsFrom(descriptionOrOptions);

    super(
      HttpException.createBody(
        objectOrError,
        description!,
        HttpStatus.NOT_IMPLEMENTED,
      ),
      HttpStatus.NOT_IMPLEMENTED,
      httpExceptionOptions,
    );
  }
}
