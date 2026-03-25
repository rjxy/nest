import { pathToFileURL } from 'url';
import { Logger } from '../../services/logger.service';
import { FileValidatorContext } from './file-validator-context.interface';
import { FileValidator } from './file-validator.interface';
import { IFile } from './interfaces';
import { loadEsm } from 'load-esm';

/**
 * 文件类型验证器的日志记录器
 */
const logger = new Logger('FileTypeValidator');

/**
 * 文件类型验证器上下文类型
 */
type FileTypeValidatorContext = FileValidatorContext<
  Omit<FileTypeValidatorOptions, 'errorMessage'>
>;

/**
 * FileTypeValidator 的配置选项
 */
export type FileTypeValidatorOptions = {
  /**
   * 期望的文件类型
   * 可以是 MIME 类型字符串或用于匹配多种类型的正则表达式
   *
   * 示例（字符串）：
   * ```typescript
   * fileType: 'image/png'
   * ```
   *
   * 示例（正则表达式）：
   * ```typescript
   * fileType: /^image\/(png|jpeg)$/
   * ```
   */
  fileType: string | RegExp;

  /**
   * 文件类型验证失败时的自定义错误消息
   * 可以是静态字符串，也可以是接收验证上下文并返回动态错误消息的工厂函数
   *
   * 示例（静态消息）：
   * ```typescript
   * new FileTypeValidator({ fileType: 'image/png', errorMessage: '只允许 PNG 格式' })
   * ```
   *
   * 示例（动态消息）：
   * ```typescript
   * new FileTypeValidator({
   *   fileType: 'image/png',
   *   errorMessage: ctx => `收到的文件类型是 '${ctx.file?.mimetype}'，但期望的是 '${ctx.config.fileType}'`
   * })
   * ```
   */
  errorMessage?: string | ((ctx: FileTypeValidatorContext) => string);

  /**
   * 如果为 true，验证器将跳过魔数验证
   * 这在某些没有通用魔数的文件类型（如纯文本、CSV）时很有用
   * @default false
   */
  skipMagicNumbersValidation?: boolean;

  /**
   * 如果为 true，当魔数检查失败时，回退到 MIME 类型比较
   * @default false
   */
  fallbackToMimetype?: boolean;
};

/**
 * FileTypeValidator - 文件类型验证器
 *
 * 通过检查文件的魔数（magic numbers）来验证文件类型，
 * 比仅检查 MIME 类型字符串更可靠。使用 file-type 包进行魔数检测。
 *
 * 魔数说明：
 * 魔数是文件开头的特定字节序列，用于标识文件的真实类型。
 * 例如，PNG 文件以 89 50 4E 47 开头，JPEG 以 FF D8 FF 开头。
 * 这比依赖客户端提供的 MIME 类型更安全。
 *
 * 使用示例：
 * ```typescript
 * import { FileTypeValidator, ParseFilePipe } from '@nestjs/common';
 *
 * @Controller('upload')
 * export class UploadController {
 *   // 示例1：只接受 PNG 图片
 *   @Post('avatar')
 *   @UseInterceptors(FileInterceptor('file'))
 *   uploadAvatar(
 *     @UploadedFile(
 *       new ParseFilePipe({
 *         validators: [
 *           new FileTypeValidator({ fileType: 'image/png' }),
 *         ],
 *       }),
 *     )
 *     file: Express.Multer.File,
 *   ) {
 *     return { filename: file.filename };
 *   }
 *
 *   // 示例2：接受多种图片格式
 *   @Post('image')
 *   @UseInterceptors(FileInterceptor('file'))
 *   uploadImage(
 *     @UploadedFile(
 *       new ParseFilePipe({
 *         validators: [
 *           new FileTypeValidator({ fileType: /^image\/(png|jpeg|gif|webp)$/ }),
 *         ],
 *       }),
 *     )
 *     file: Express.Multer.File,
 *   ) {
 *     return { filename: file.filename };
 *   }
 *
 *   // 示例3：跳过魔数验证（适用于文本文件）
 *   @Post('document')
 *   @UseInterceptors(FileInterceptor('file'))
 *   uploadDocument(
 *     @UploadedFile(
 *       new ParseFilePipe({
 *         validators: [
 *           new FileTypeValidator({
 *             fileType: /^(text\/plain|text\/csv)$/,
 *             skipMagicNumbersValidation: true, // 文本文件没有魔数
 *           }),
 *         ],
 *       }),
 *     )
 *     file: Express.Multer.File,
 *   ) {
 *     return { filename: file.filename };
 *   }
 *
 *   // 示例4：魔数检测失败时回退到 MIME 类型
 *   @Post('flexible')
 *   @UseInterceptors(FileInterceptor('file'))
 *   uploadFlexible(
 *     @UploadedFile(
 *       new ParseFilePipe({
 *         validators: [
 *           new FileTypeValidator({
 *             fileType: 'application/pdf',
 *             fallbackToMimetype: true, // 魔数检测失败时使用 MIME 类型
 *           }),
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
 * @see [文件验证器文档](https://docs.nestjs.com/techniques/file-upload#validators)
 * @publicApi
 */
export class FileTypeValidator extends FileValidator<
  FileTypeValidatorOptions,
  IFile
> {
  /**
   * 构建验证失败时的错误消息
   *
   * @param file - 验证的文件对象
   * @returns 错误消息字符串
   */
  buildErrorMessage(file?: IFile): string {
    const { errorMessage, ...config } = this.validationOptions;

    // 如果提供了自定义错误消息，使用它
    if (errorMessage) {
      return typeof errorMessage === 'function'
        ? errorMessage({ file, config })
        : errorMessage;
    }

    // 构建默认错误消息
    if (file?.mimetype) {
      const baseMessage = `Validation failed (current file type is ${file.mimetype}, expected type is ${this.validationOptions.fileType})`;

      // 如果启用了 fallbackToMimetype，说明魔数检测失败，添加说明
      if (this.validationOptions.fallbackToMimetype) {
        return `${baseMessage} - magic number detection failed, used mimetype fallback`;
      }

      return baseMessage;
    }

    return `Validation failed (expected type is ${this.validationOptions.fileType})`;
  }

  /**
   * 验证文件类型是否有效
   *
   * @param file - 要验证的文件对象
   * @returns 如果文件类型有效返回 true
   */
  async isValid(file?: IFile): Promise<boolean> {
    // 没有验证选项时，认为有效
    if (!this.validationOptions) {
      return true;
    }

    const isFileValid = !!file && 'mimetype' in file;

    // 如果设置跳过魔数验证，直接比较 MIME 类型
    if (this.validationOptions.skipMagicNumbersValidation) {
      return (
        isFileValid && !!file.mimetype.match(this.validationOptions.fileType)
      );
    }

    if (!isFileValid) return false;

    // 没有 buffer 时的处理
    if (!file.buffer) {
      if (this.validationOptions.fallbackToMimetype) {
        return !!file.mimetype.match(this.validationOptions.fileType);
      }
      return false;
    }

    try {
      // 动态加载 file-type ESM 模块
      let fileTypeModule: string;
      try {
        const resolvedPath = require.resolve('file-type');
        fileTypeModule = pathToFileURL(resolvedPath).href;
      } catch {
        fileTypeModule = 'file-type';
      }
      const { fileTypeFromBuffer } =
        await loadEsm<typeof import('file-type')>(fileTypeModule);
      const fileType = await fileTypeFromBuffer(file.buffer);

      if (fileType) {
        // 将检测到的 MIME 类型与允许的类型匹配
        return !!fileType.mime.match(this.validationOptions.fileType);
      }

      // 回退逻辑：如果 file-type 无法检测魔数（如文件太小），
      // 可选择回退到 MIME 类型字符串进行兼容性匹配。
      // 这对纯文本、CSV 或没有可识别签名的文件很有用。
      if (this.validationOptions.fallbackToMimetype) {
        return !!file.mimetype.match(this.validationOptions.fileType);
      }
      return false;
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);

      // 检查常见的 ESM 加载问题
      if (
        errorMessage.includes('ERR_VM_DYNAMIC_IMPORT_CALLBACK_MISSING') ||
        errorMessage.includes('Cannot find module') ||
        errorMessage.includes('ERR_MODULE_NOT_FOUND')
      ) {
        logger.warn(
          `Failed to load the "file-type" package for magic number validation. ` +
            `If you are using Jest, run it with NODE_OPTIONS="--experimental-vm-modules". ` +
            `Error: ${errorMessage}`,
        );
      }

      // 如果启用回退，使用 MIME 类型验证
      if (this.validationOptions.fallbackToMimetype) {
        return !!file.mimetype.match(this.validationOptions.fileType);
      }
      return false;
    }
  }
}
