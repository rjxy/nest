import { HttpStatus } from '../enums/http-status.enum';
import { HttpException, HttpExceptionOptions } from './http.exception';

/**
 * UnsupportedMediaTypeException - 不支持的媒体类型异常 (HTTP 415)
 *
 * 表示服务器拒绝接受请求，因为请求的内容类型（Content-Type）不被支持。
 * 这是服务器表示无法处理特定格式数据的标准方式。
 *
 * ## HTTP 状态码
 * **415 Unsupported Media Type** - 请求的媒体类型不被支持
 *
 * ## 常见使用场景
 * - 上传不支持的文件类型
 * - 请求的 Content-Type 不被接受
 * - 需要 JSON 但发送了 XML
 * - 图片格式不符合要求
 *
 * ## 代码示例
 *
 * ```typescript
 * import { UnsupportedMediaTypeException, Controller, Post, Headers, UseInterceptors, UploadedFile } from '@nestjs/common';
 * import { FileInterceptor } from '@nestjs/platform-express';
 *
 * @Controller('upload')
 * export class UploadController {
 *   // 检查 Content-Type
 *   @Post('json')
 *   createFromJson(@Headers('content-type') contentType: string, @Body() data: any) {
 *     if (!contentType?.includes('application/json')) {
 *       throw new UnsupportedMediaTypeException('仅支持 application/json 格式');
 *       // 响应: { "statusCode": 415, "message": "仅支持 application/json 格式", "error": "Unsupported Media Type" }
 *     }
 *     return this.service.create(data);
 *   }
 * }
 *
 * // 文件类型验证
 * @Controller('images')
 * export class ImageController {
 *   private readonly allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
 *
 *   @Post()
 *   @UseInterceptors(FileInterceptor('image'))
 *   uploadImage(@UploadedFile() file: Express.Multer.File) {
 *     if (!this.allowedTypes.includes(file.mimetype)) {
 *       throw new UnsupportedMediaTypeException({
 *         message: '不支持的图片格式',
 *         supportedTypes: this.allowedTypes,
 *         receivedType: file.mimetype
 *       });
 *     }
 *     return this.imageService.save(file);
 *   }
 * }
 *
 * // 文档上传
 * @Post('document')
 * uploadDocument(@UploadedFile() file: Express.Multer.File) {
 *   const allowedExtensions = ['.pdf', '.doc', '.docx'];
 *   const ext = path.extname(file.originalname).toLowerCase();
 *
 *   if (!allowedExtensions.includes(ext)) {
 *     throw new UnsupportedMediaTypeException({
 *       message: '不支持的文档格式',
 *       allowed: allowedExtensions.join(', '),
 *       received: ext
 *     });
 *   }
 * }
 * ```
 *
 * @publicApi
 */
export class UnsupportedMediaTypeException extends HttpException {
  /**
   * 创建一个 UnsupportedMediaTypeException 实例
   *
   * @param objectOrError - 错误消息字符串或自定义响应对象
   * @param descriptionOrOptions - 错误描述字符串或包含 cause 和 description 的选项对象
   */
  constructor(
    objectOrError?: any,
    descriptionOrOptions:
      | string
      | HttpExceptionOptions = 'Unsupported Media Type',
  ) {
    const { description, httpExceptionOptions } =
      HttpException.extractDescriptionAndOptionsFrom(descriptionOrOptions);

    super(
      HttpException.createBody(
        objectOrError,
        description!,
        HttpStatus.UNSUPPORTED_MEDIA_TYPE,
      ),
      HttpStatus.UNSUPPORTED_MEDIA_TYPE,
      httpExceptionOptions,
    );
  }
}
