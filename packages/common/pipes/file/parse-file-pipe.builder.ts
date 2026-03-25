import {
  FileTypeValidator,
  FileTypeValidatorOptions,
} from './file-type.validator';
import { FileValidator } from './file-validator.interface';
import {
  MaxFileSizeValidator,
  MaxFileSizeValidatorOptions,
} from './max-file-size.validator';
import { ParseFileOptions } from './parse-file-options.interface';
import { ParseFilePipe } from './parse-file.pipe';

/**
 * ParseFilePipeBuilder - 文件管道构建器
 *
 * 使用构建器模式（Builder Pattern）创建 ParseFilePipe 实例。
 * 提供流畅的 API 来添加验证器并构建管道。
 *
 * 优势：
 * - 链式调用，代码更简洁
 * - 类型安全的验证器配置
 * - 可重用的构建器实例
 *
 * 使用示例：
 * ```typescript
 * import { ParseFilePipeBuilder } from '@nestjs/common';
 *
 * @Controller('upload')
 * export class UploadController {
 *   // 示例1：基本用法
 *   @Post('avatar')
 *   @UseInterceptors(FileInterceptor('file'))
 *   uploadAvatar(
 *     @UploadedFile(
 *       new ParseFilePipeBuilder()
 *         .addMaxSizeValidator({ maxSize: 1024 * 1024 }) // 1 MB
 *         .addFileTypeValidator({ fileType: 'image/png' })
 *         .build(),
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
 *       new ParseFilePipeBuilder()
 *         .addMaxSizeValidator({ maxSize: 5 * 1024 * 1024 }) // 5 MB
 *         .addFileTypeValidator({ fileType: /^image\/(png|jpeg|gif|webp)$/ })
 *         .build(),
 *     )
 *     file: Express.Multer.File,
 *   ) {
 *     return { filename: file.filename };
 *   }
 *
 *   // 示例3：可选文件上传
 *   @Post('profile')
 *   @UseInterceptors(FileInterceptor('file'))
 *   updateProfile(
 *     @UploadedFile(
 *       new ParseFilePipeBuilder()
 *         .addMaxSizeValidator({ maxSize: 1024 * 1024 })
 *         .addFileTypeValidator({ fileType: /^image\/(png|jpeg)$/ })
 *         .build({ fileIsRequired: false }), // 文件可选
 *     )
 *     file?: Express.Multer.File,
 *   ) {
 *     if (file) {
 *       // 处理上传的文件
 *     }
 *     return { success: true };
 *   }
 *
 *   // 示例4：自定义错误状态码
 *   @Post('document')
 *   @UseInterceptors(FileInterceptor('file'))
 *   uploadDocument(
 *     @UploadedFile(
 *       new ParseFilePipeBuilder()
 *         .addMaxSizeValidator({ maxSize: 10 * 1024 * 1024 })
 *         .addFileTypeValidator({ fileType: 'application/pdf' })
 *         .build({
 *           errorHttpStatusCode: HttpStatus.UNPROCESSABLE_ENTITY,
 *         }),
 *     )
 *     file: Express.Multer.File,
 *   ) {
 *     return { filename: file.filename };
 *   }
 *
 *   // 示例5：添加自定义验证器
 *   @Post('special')
 *   @UseInterceptors(FileInterceptor('file'))
 *   uploadSpecial(
 *     @UploadedFile(
 *       new ParseFilePipeBuilder()
 *         .addMaxSizeValidator({ maxSize: 1024 * 1024 })
 *         .addValidator(new MyCustomValidator({ /* options *\/ }))
 *         .build(),
 *     )
 *     file: Express.Multer.File,
 *   ) {
 *     return { filename: file.filename };
 *   }
 * }
 * ```
 *
 * @publicApi
 */
export class ParseFilePipeBuilder {
  /**
   * 验证器列表
   */
  private validators: FileValidator[] = [];

  /**
   * 添加最大文件大小验证器
   *
   * @param options - 验证器配置选项
   * @returns 构建器实例（支持链式调用）
   */
  addMaxSizeValidator(options: MaxFileSizeValidatorOptions) {
    return this.addValidator(new MaxFileSizeValidator(options));
  }

  /**
   * 添加文件类型验证器
   *
   * @param options - 验证器配置选项
   * @returns 构建器实例（支持链式调用）
   */
  addFileTypeValidator(options: FileTypeValidatorOptions) {
    return this.addValidator(new FileTypeValidator(options));
  }

  /**
   * 添加自定义验证器
   *
   * @param validator - 验证器实例
   * @returns 构建器实例（支持链式调用）
   */
  addValidator(validator: FileValidator) {
    this.validators.push(validator);
    return this;
  }

  /**
   * 构建 ParseFilePipe 实例
   *
   * 构建完成后，验证器列表会被清空，
   * 允许重用同一个构建器实例创建新的管道。
   *
   * @param additionalOptions - 额外的管道配置选项
   * @returns ParseFilePipe 实例
   */
  build(
    additionalOptions?: Omit<ParseFileOptions, 'validators'>,
  ): ParseFilePipe {
    const parseFilePipe = new ParseFilePipe({
      ...additionalOptions,
      validators: this.validators,
    });

    // 清空验证器列表，允许重用构建器
    this.validators = [];
    return parseFilePipe;
  }
}
