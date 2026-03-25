import { HttpStatus } from '../enums/http-status.enum';
import { HttpException, HttpExceptionOptions } from './http.exception';

/**
 * NotFoundException - 资源未找到异常 (HTTP 404)
 *
 * 表示服务器无法找到请求的资源。这是最常用的异常之一，
 * 当请求的实体、页面或 API 端点不存在时抛出。
 *
 * ## HTTP 状态码
 * **404 Not Found** - 服务器找不到请求的资源
 *
 * ## 常见使用场景
 * - 根据 ID 查询数据库记录不存在
 * - 请求的 API 路径不存在
 * - 文件或资源不存在
 * - URL 中的参数对应的实体已被删除
 *
 * ## 代码示例
 *
 * ```typescript
 * import { NotFoundException, Controller, Get, Param } from '@nestjs/common';
 *
 * @Controller('users')
 * export class UsersController {
 *   // 基本用法
 *   @Get(':id')
 *   async findOne(@Param('id') id: string) {
 *     const user = await this.usersService.findById(id);
 *     if (!user) {
 *       throw new NotFoundException('用户不存在');
 *       // 响应: { "statusCode": 404, "message": "用户不存在", "error": "Not Found" }
 *     }
 *     return user;
 *   }
 *
 *   // 带详细信息
 *   @Get(':id/profile')
 *   async getProfile(@Param('id') id: string) {
 *     const user = await this.usersService.findById(id);
 *     if (!user) {
 *       throw new NotFoundException(`ID 为 ${id} 的用户不存在`);
 *     }
 *     return user.profile;
 *   }
 * }
 *
 * // 在服务层使用
 * @Injectable()
 * export class ArticleService {
 *   async findArticle(slug: string): Promise<Article> {
 *     const article = await this.articleRepository.findOne({ where: { slug } });
 *
 *     if (!article) {
 *       throw new NotFoundException({
 *         statusCode: 404,
 *         code: 'ARTICLE_NOT_FOUND',
 *         message: '文章不存在',
 *         slug
 *       });
 *     }
 *
 *     return article;
 *   }
 * }
 *
 * // 自定义错误响应
 * throw new NotFoundException({
 *   statusCode: 404,
 *   error: 'Resource Not Found',
 *   message: '请求的资源不存在或已被删除',
 *   suggestion: '请检查 URL 是否正确，或联系管理员'
 * });
 *
 * // 带错误原因追踪
 * try {
 *   const file = await this.fileService.read(path);
 * } catch (error) {
 *   throw new NotFoundException('文件不存在', {
 *     cause: error,
 *     description: `路径: ${path}`
 *   });
 * }
 * ```
 *
 * @publicApi
 */
export class NotFoundException extends HttpException {
  /**
   * 创建一个 NotFoundException 实例
   *
   * @param objectOrError - 错误消息字符串或自定义响应对象
   * @param descriptionOrOptions - 错误描述字符串或包含 cause 和 description 的选项对象
   *
   * @example
   * ```typescript
   * // 默认消息
   * throw new NotFoundException();
   * // 响应: { "statusCode": 404, "message": "Not Found" }
   *
   * // 自定义消息
   * throw new NotFoundException('商品不存在');
   * // 响应: { "statusCode": 404, "message": "商品不存在", "error": "Not Found" }
   *
   * // 带资源类型
   * throw new NotFoundException('用户 #123 不存在');
   * ```
   */
  constructor(
    objectOrError?: any,
    descriptionOrOptions: string | HttpExceptionOptions = 'Not Found',
  ) {
    const { description, httpExceptionOptions } =
      HttpException.extractDescriptionAndOptionsFrom(descriptionOrOptions);

    super(
      HttpException.createBody(
        objectOrError,
        description!,
        HttpStatus.NOT_FOUND,
      ),
      HttpStatus.NOT_FOUND,
      httpExceptionOptions,
    );
  }
}
