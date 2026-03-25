import { IFile } from './interfaces';

/**
 * FileValidator - 文件验证器抽象基类
 *
 * 定义文件验证器的标准接口，可以添加到 ParseFilePipe 中使用。
 * 所有自定义文件验证器都应继承此类。
 *
 * 核心方法：
 * - isValid: 判断文件是否有效（必须实现）
 * - buildErrorMessage: 构建验证失败时的错误消息（必须实现）
 *
 * 内置验证器：
 * - FileTypeValidator: 验证文件 MIME 类型
 * - MaxFileSizeValidator: 验证文件大小上限
 *
 * 创建自定义验证器示例：
 * ```typescript
 * import { FileValidator } from '@nestjs/common';
 *
 * // 自定义验证器：检查文件名格式
 * export class FileNameValidator extends FileValidator<{ pattern: RegExp }> {
 *   isValid(file?: IFile): boolean {
 *     if (!file) return false;
 *     // 假设文件对象有 originalname 属性
 *     return this.validationOptions.pattern.test((file as any).originalname);
 *   }
 *
 *   buildErrorMessage(file: any): string {
 *     return `文件名 "${file?.originalname}" 不符合要求的格式`;
 *   }
 * }
 *
 * // 使用自定义验证器
 * @Post('upload')
 * @UseInterceptors(FileInterceptor('file'))
 * uploadFile(
 *   @UploadedFile(
 *     new ParseFilePipe({
 *       validators: [
 *         new FileNameValidator({ pattern: /^[a-zA-Z0-9_-]+\.(jpg|png)$/ }),
 *       ],
 *     }),
 *   )
 *   file: Express.Multer.File,
 * ) {
 *   return { filename: file.originalname };
 * }
 * ```
 *
 * @typeParam TValidationOptions - 验证选项类型
 * @typeParam TFile - 文件类型，默认为 IFile
 *
 * @see ParseFilePipe
 * @publicApi
 */
export abstract class FileValidator<
  TValidationOptions = Record<string, any>,
  TFile extends IFile = IFile,
> {
  /**
   * 创建文件验证器实例
   *
   * @param validationOptions - 验证配置选项
   */
  constructor(protected readonly validationOptions: TValidationOptions) {}

  /**
   * 判断文件是否有效
   *
   * 根据构造函数传入的选项验证文件。
   * 可以是同步或异步方法。
   *
   * @param file - 请求对象中的文件，可以是单个文件、文件数组或文件字典
   * @returns 如果文件有效返回 true，否则返回 false
   */
  abstract isValid(
    file?: TFile | TFile[] | Record<string, TFile[]>,
  ): boolean | Promise<boolean>;

  /**
   * 构建验证失败时的错误消息
   *
   * @param file - 请求对象中的文件
   * @returns 错误消息字符串
   */
  abstract buildErrorMessage(file: any): string;
}
