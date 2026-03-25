import { FileValidatorContext } from './file-validator-context.interface';
import { FileValidator } from './file-validator.interface';
import { IFile } from './interfaces';

/**
 * 最大文件大小验证器上下文类型
 */
type MaxFileSizeValidatorContext = FileValidatorContext<
  Omit<MaxFileSizeValidatorOptions, 'errorMessage' | 'message'>
>;

/**
 * MaxFileSizeValidator 的配置选项
 */
export type MaxFileSizeValidatorOptions = {
  /**
   * 允许的最大文件大小（单位：字节）
   *
   * 常用大小参考：
   * - 1 KB = 1024 字节
   * - 1 MB = 1024 * 1024 = 1048576 字节
   * - 1 GB = 1024 * 1024 * 1024 = 1073741824 字节
   *
   * 示例：
   * ```typescript
   * maxSize: 1024 * 1024      // 1 MB
   * maxSize: 5 * 1024 * 1024  // 5 MB
   * ```
   */
  maxSize: number;

  /**
   * @deprecated 请使用 `errorMessage` 替代
   */
  message?: string | ((maxSize: number) => string);

  /**
   * 文件大小验证失败时的自定义错误消息
   * 可以是静态字符串，也可以是接收验证上下文并返回动态错误消息的工厂函数
   *
   * 示例（静态消息）：
   * ```typescript
   * new MaxFileSizeValidator({ maxSize: 1000, errorMessage: '文件大小超出限制' })
   * ```
   *
   * 示例（动态消息）：
   * ```typescript
   * new MaxFileSizeValidator({
   *   maxSize: 1000,
   *   errorMessage: ctx => `收到的文件大小是 ${ctx.file?.size}，但必须小于 ${ctx.config.maxSize}。`
   * })
   * ```
   */
  errorMessage?: string | ((ctx: MaxFileSizeValidatorContext) => string);
};

/**
 * MaxFileSizeValidator - 最大文件大小验证器
 *
 * 验证上传的文件大小是否在允许的范围内。
 * 这是文件上传时最常用的验证器之一，用于防止上传过大的文件。
 *
 * 使用示例：
 * ```typescript
 * import { MaxFileSizeValidator, ParseFilePipe } from '@nestjs/common';
 *
 * @Controller('upload')
 * export class UploadController {
 *   // 示例1：限制文件大小为 1MB
 *   @Post('avatar')
 *   @UseInterceptors(FileInterceptor('file'))
 *   uploadAvatar(
 *     @UploadedFile(
 *       new ParseFilePipe({
 *         validators: [
 *           new MaxFileSizeValidator({ maxSize: 1024 * 1024 }), // 1 MB
 *         ],
 *       }),
 *     )
 *     file: Express.Multer.File,
 *   ) {
 *     return { filename: file.filename };
 *   }
 *
 *   // 示例2：自定义错误消息
 *   @Post('document')
 *   @UseInterceptors(FileInterceptor('file'))
 *   uploadDocument(
 *     @UploadedFile(
 *       new ParseFilePipe({
 *         validators: [
 *           new MaxFileSizeValidator({
 *             maxSize: 5 * 1024 * 1024, // 5 MB
 *             errorMessage: '文件大小不能超过 5MB',
 *           }),
 *         ],
 *       }),
 *     )
 *     file: Express.Multer.File,
 *   ) {
 *     return { filename: file.filename };
 *   }
 *
 *   // 示例3：动态错误消息
 *   @Post('image')
 *   @UseInterceptors(FileInterceptor('file'))
 *   uploadImage(
 *     @UploadedFile(
 *       new ParseFilePipe({
 *         validators: [
 *           new MaxFileSizeValidator({
 *             maxSize: 2 * 1024 * 1024, // 2 MB
 *             errorMessage: ctx => {
 *               const sizeInMB = (ctx.file?.size ?? 0) / (1024 * 1024);
 *               const maxInMB = ctx.config.maxSize / (1024 * 1024);
 *               return `文件大小 ${sizeInMB.toFixed(2)}MB 超过了限制 ${maxInMB}MB`;
 *             },
 *           }),
 *         ],
 *       }),
 *     )
 *     file: Express.Multer.File,
 *   ) {
 *     return { filename: file.filename };
 *   }
 *
 *   // 示例4：结合文件类型验证
 *   @Post('profile-photo')
 *   @UseInterceptors(FileInterceptor('file'))
 *   uploadProfilePhoto(
 *     @UploadedFile(
 *       new ParseFilePipe({
 *         validators: [
 *           new MaxFileSizeValidator({ maxSize: 1024 * 1024 }), // 1 MB
 *           new FileTypeValidator({ fileType: /^image\/(png|jpeg)$/ }),
 *         ],
 *       }),
 *     )
 *     file: Express.Multer.File,
 *   ) {
 *     return { filename: file.filename };
 *   }
 * }
 * ```
 *
 * @see [文件验证器文档](https://docs.nestjs.com/techniques/file-upload#file-validation)
 * @publicApi
 */
export class MaxFileSizeValidator extends FileValidator<
  MaxFileSizeValidatorOptions,
  IFile
> {
  /**
   * 构建验证失败时的错误消息
   *
   * @param file - 验证的文件对象
   * @returns 错误消息字符串
   */
  buildErrorMessage(file?: IFile): string {
    const { errorMessage, message, ...config } = this.validationOptions;

    // 优先使用新的 errorMessage 选项
    if (errorMessage) {
      return typeof errorMessage === 'function'
        ? errorMessage({ file, config })
        : errorMessage;
    }

    // 兼容旧的 message 选项（已废弃）
    if (message) {
      return typeof message === 'function'
        ? message(this.validationOptions.maxSize)
        : message;
    }

    // 默认错误消息
    if (file?.size) {
      return `Validation failed (current file size is ${file.size}, expected size is less than ${this.validationOptions.maxSize})`;
    }
    return `Validation failed (expected size is less than ${this.validationOptions.maxSize})`;
  }

  /**
   * 验证文件大小是否有效
   *
   * @param file - 要验证的文件对象
   * @returns 如果文件大小在限制内返回 true
   */
  public isValid(file?: IFile): boolean {
    // 没有验证选项或没有文件时，认为有效
    if (!this.validationOptions || !file) {
      return true;
    }

    // 检查文件大小是否小于最大限制
    return 'size' in file && file.size < this.validationOptions.maxSize;
  }
}
