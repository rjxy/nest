import { HttpStatus } from '../enums/http-status.enum';
import { HttpException, HttpExceptionOptions } from './http.exception';

/**
 * GoneException - 资源已删除异常 (HTTP 410)
 *
 * 表示目标资源曾经存在但现在已被永久删除。与 404 不同，410 表示资源曾存在，
 * 且服务器知道它已被永久移除，将来也不会恢复。
 *
 * ## HTTP 状态码
 * **410 Gone** - 请求的资源已被永久删除
 *
 * ## 410 vs 404 的区别
 * - **404 Not Found**: 资源不存在（可能从未存在，也可能是临时不可用）
 * - **410 Gone**: 资源曾经存在，但已被永久删除，且不会再恢复
 *
 * ## 常见使用场景
 * - 已归档的内容不再可用
 * - 用户账号被永久删除
 * - 活动或促销已结束
 * - API 版本已废弃
 * - 内容因法律原因被移除
 *
 * ## 代码示例
 *
 * ```typescript
 * import { GoneException, Controller, Get, Param } from '@nestjs/common';
 *
 * @Controller('articles')
 * export class ArticlesController {
 *   @Get(':id')
 *   async findOne(@Param('id') id: string) {
 *     const article = await this.articlesService.findById(id);
 *
 *     if (!article) {
 *       // 检查是否曾经存在
 *       const wasDeleted = await this.articlesService.wasDeleted(id);
 *       if (wasDeleted) {
 *         throw new GoneException('该文章已被作者删除');
 *         // 响应: { "statusCode": 410, "message": "该文章已被作者删除", "error": "Gone" }
 *       }
 *       throw new NotFoundException('文章不存在');
 *     }
 *     return article;
 *   }
 * }
 *
 * // 活动结束
 * @Controller('promotions')
 * export class PromotionsController {
 *   @Get(':code')
 *   async getPromotion(@Param('code') code: string) {
 *     const promotion = await this.promotionService.findByCode(code);
 *
 *     if (promotion && promotion.endDate < new Date()) {
 *       throw new GoneException({
 *         message: '该促销活动已结束',
 *         endedAt: promotion.endDate
 *       });
 *     }
 *   }
 * }
 *
 * // API 版本废弃
 * @Controller('api/v1')
 * export class DeprecatedApiController {
 *   @All('*')
 *   handleAll() {
 *     throw new GoneException({
 *       message: 'API v1 已于 2024年1月1日 停止服务',
 *       suggestion: '请迁移至 /api/v2'
 *     });
 *   }
 * }
 * ```
 *
 * @publicApi
 */
export class GoneException extends HttpException {
  /**
   * 创建一个 GoneException 实例
   *
   * @param objectOrError - 错误消息字符串或自定义响应对象
   * @param descriptionOrOptions - 错误描述字符串或包含 cause 和 description 的选项对象
   */
  constructor(
    objectOrError?: any,
    descriptionOrOptions: string | HttpExceptionOptions = 'Gone',
  ) {
    const { description, httpExceptionOptions } =
      HttpException.extractDescriptionAndOptionsFrom(descriptionOrOptions);

    super(
      HttpException.createBody(objectOrError, description!, HttpStatus.GONE),
      HttpStatus.GONE,
      httpExceptionOptions,
    );
  }
}
