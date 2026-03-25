import { HttpStatus } from '../enums/http-status.enum';
import { HttpException, HttpExceptionOptions } from './http.exception';

/**
 * PayloadTooLargeException - 请求体过大异常 (HTTP 413)
 *
 * 表示请求实体的大小超过了服务器定义的限制。服务器可能会关闭连接
 * 或返回 Retry-After 头字段。
 *
 * ## HTTP 状态码
 * **413 Payload Too Large** - 请求体超过服务器限制
 *
 * ## 常见使用场景
 * - 上传文件超过大小限制
 * - POST/PUT 请求体过大
 * - JSON 数据量超过限制
 * - 批量操作的数据条数过多
 *
 * ## 代码示例
 *
 * ```typescript
 * import { PayloadTooLargeException, Controller, Post, UseInterceptors, UploadedFile } from '@nestjs/common';
 * import { FileInterceptor } from '@nestjs/platform-express';
 *
 * @Controller('upload')
 * export class UploadController {
 *   private readonly MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
 *
 *   @Post('file')
 *   @UseInterceptors(FileInterceptor('file'))
 *   uploadFile(@UploadedFile() file: Express.Multer.File) {
 *     if (file.size > this.MAX_FILE_SIZE) {
 *       throw new PayloadTooLargeException('文件大小不能超过 10MB');
 *       // 响应: { "statusCode": 413, "message": "文件大小不能超过 10MB", "error": "Payload Too Large" }
 *     }
 *     return this.fileService.save(file);
 *   }
 * }
 *
 * // 批量操作限制
 * @Controller('batch')
 * export class BatchController {
 *   private readonly MAX_BATCH_SIZE = 1000;
 *
 *   @Post('import')
 *   async batchImport(@Body() items: ImportDto[]) {
 *     if (items.length > this.MAX_BATCH_SIZE) {
 *       throw new PayloadTooLargeException({
 *         message: `批量导入数量超过限制`,
 *         maxAllowed: this.MAX_BATCH_SIZE,
 *         received: items.length
 *       });
 *     }
 *     return this.importService.batchImport(items);
 *   }
 * }
 *
 * // 图片上传
 * @Post('avatar')
 * uploadAvatar(@UploadedFile() file: Express.Multer.File) {
 *   const maxSize = 2 * 1024 * 1024; // 2MB
 *   if (file.size > maxSize) {
 *     throw new PayloadTooLargeException({
 *       message: '头像图片过大',
 *       maxSize: '2MB',
 *       currentSize: `${(file.size / 1024 / 1024).toFixed(2)}MB`
 *     });
 *   }
 * }
 * ```
 *
 * @publicApi
 */
export class PayloadTooLargeException extends HttpException {
  /**
   * 创建一个 PayloadTooLargeException 实例
   *
   * @param objectOrError - 错误消息字符串或自定义响应对象
   * @param descriptionOrOptions - 错误描述字符串或包含 cause 和 description 的选项对象
   */
  constructor(
    objectOrError?: any,
    descriptionOrOptions: string | HttpExceptionOptions = 'Payload Too Large',
  ) {
    const { description, httpExceptionOptions } =
      HttpException.extractDescriptionAndOptionsFrom(descriptionOrOptions);

    super(
      HttpException.createBody(
        objectOrError,
        description!,
        HttpStatus.PAYLOAD_TOO_LARGE,
      ),
      HttpStatus.PAYLOAD_TOO_LARGE,
      httpExceptionOptions,
    );
  }
}
