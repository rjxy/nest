import { Injectable, Optional } from '../../decorators/core';
import { HttpStatus } from '../../enums';
import { PipeTransform } from '../../interfaces/features/pipe-transform.interface';
import { HttpErrorByCode } from '../../utils/http-error-by-code.util';
import { isEmpty, isObject, isUndefined } from '../../utils/shared.utils';
import { FileValidator } from './file-validator.interface';
import { ParseFileOptions } from './parse-file-options.interface';

/**
 * ParseFilePipe - 文件解析管道
 *
 * 用于验证通过 @UploadedFile() 装饰器接收的上传文件。
 * 可以使用内置的验证器（FileTypeValidator、MaxFileSizeValidator）
 * 或实现 FileValidator 接口的自定义验证器。
 *
 * 核心特性：
 * - 支持单文件和多文件验证
 * - 可组合多个验证器
 * - 可配置文件是否必需
 * - 自定义错误响应
 *
 * 使用示例：
 * ```typescript
 * import {
 *   ParseFilePipe,
 *   MaxFileSizeValidator,
 *   FileTypeValidator,
 * } from '@nestjs/common';
 *
 * @Controller('upload')
 * export class UploadController {
 *   // 示例1：单文件上传验证
 *   @Post('single')
 *   @UseInterceptors(FileInterceptor('file'))
 *   uploadSingle(
 *     @UploadedFile(
 *       new ParseFilePipe({
 *         validators: [
 *           new MaxFileSizeValidator({ maxSize: 1024 * 1024 }), // 1 MB
 *           new FileTypeValidator({ fileType: 'image/png' }),
 *         ],
 *       }),
 *     )
 *     file: Express.Multer.File,
 *   ) {
 *     return { filename: file.filename };
 *   }
 *
 *   // 示例2：多文件上传验证
 *   @Post('multiple')
 *   @UseInterceptors(FilesInterceptor('files', 10))
 *   uploadMultiple(
 *     @UploadedFiles(
 *       new ParseFilePipe({
 *         validators: [
 *           new MaxFileSizeValidator({ maxSize: 5 * 1024 * 1024 }),
 *           new FileTypeValidator({ fileType: /^image\/(png|jpeg)$/ }),
 *         ],
 *       }),
 *     )
 *     files: Express.Multer.File[],
 *   ) {
 *     return { count: files.length };
 *   }
 *
 *   // 示例3：可选文件
 *   @Post('optional')
 *   @UseInterceptors(FileInterceptor('file'))
 *   uploadOptional(
 *     @UploadedFile(
 *       new ParseFilePipe({
 *         fileIsRequired: false, // 文件不是必需的
 *         validators: [
 *           new MaxFileSizeValidator({ maxSize: 1024 * 1024 }),
 *         ],
 *       }),
 *     )
 *     file?: Express.Multer.File,
 *   ) {
 *     if (file) {
 *       return { filename: file.filename };
 *     }
 *     return { message: '没有上传文件' };
 *   }
 *
 *   // 示例4：自定义错误处理
 *   @Post('custom-error')
 *   @UseInterceptors(FileInterceptor('file'))
 *   uploadCustomError(
 *     @UploadedFile(
 *       new ParseFilePipe({
 *         errorHttpStatusCode: HttpStatus.UNPROCESSABLE_ENTITY,
 *         exceptionFactory: (error) => {
 *           throw new UnprocessableEntityException(`文件验证失败: ${error}`);
 *         },
 *         validators: [
 *           new FileTypeValidator({ fileType: 'application/pdf' }),
 *         ],
 *       }),
 *     )
 *     file: Express.Multer.File,
 *   ) {
 *     return { filename: file.filename };
 *   }
 *
 *   // 示例5：使用 ParseFilePipeBuilder（推荐）
 *   @Post('builder')
 *   @UseInterceptors(FileInterceptor('file'))
 *   uploadWithBuilder(
 *     @UploadedFile(
 *       new ParseFilePipeBuilder()
 *         .addMaxSizeValidator({ maxSize: 1024 * 1024 })
 *         .addFileTypeValidator({ fileType: 'image/png' })
 *         .build(),
 *     )
 *     file: Express.Multer.File,
 *   ) {
 *     return { filename: file.filename };
 *   }
 * }
 * ```
 *
 * 依赖安装（用于文件上传）：
 * ```bash
 * npm install @types/multer
 * ```
 *
 * @see [内置管道文档](https://docs.nestjs.com/pipes#built-in-pipes)
 * @publicApi
 */
@Injectable()
export class ParseFilePipe implements PipeTransform<any> {
  /**
   * 异常工厂函数
   */
  protected exceptionFactory: (error: string) => any;

  /**
   * 验证器列表
   */
  private readonly validators: FileValidator[];

  /**
   * 是否要求文件必须存在
   */
  private readonly fileIsRequired: boolean;

  /**
   * 创建 ParseFilePipe 实例
   *
   * @param options - 管道配置选项
   */
  constructor(@Optional() options: ParseFileOptions = {}) {
    const {
      exceptionFactory,
      errorHttpStatusCode = HttpStatus.BAD_REQUEST,
      validators = [],
      fileIsRequired,
    } = options;

    this.exceptionFactory =
      exceptionFactory ||
      (error => new HttpErrorByCode[errorHttpStatusCode](error));

    this.validators = validators;
    // 默认要求文件必须存在
    this.fileIsRequired = fileIsRequired ?? true;
  }

  /**
   * 转换方法 - 管道的核心处理逻辑
   *
   * @param value - 上传的文件或文件数组
   * @returns 验证通过后返回原始值
   * @throws 如果文件验证失败则抛出异常
   */
  async transform(value: any): Promise<any> {
    const areThereAnyFilesIn = this.thereAreNoFilesIn(value);

    // 如果没有文件且文件是必需的，抛出错误
    if (areThereAnyFilesIn && this.fileIsRequired) {
      throw this.exceptionFactory('File is required');
    }

    // 如果有文件且有验证器，执行验证
    if (!areThereAnyFilesIn && this.validators.length) {
      await this.validateFilesOrFile(value);
    }

    return value;
  }

  /**
   * 验证文件或文件数组
   *
   * @param value - 文件或文件数组
   */
  private async validateFilesOrFile(value: any): Promise<void> {
    if (Array.isArray(value)) {
      // 并行验证所有文件
      await Promise.all(value.map(f => this.validate(f)));
    } else {
      await this.validate(value);
    }
  }

  /**
   * 检查是否没有文件
   *
   * @param value - 要检查的值
   * @returns 如果没有文件返回 true
   */
  private thereAreNoFilesIn(value: any): boolean {
    const isEmptyArray = Array.isArray(value) && isEmpty(value);
    const isEmptyObject = isObject(value) && isEmpty(Object.keys(value));
    return isUndefined(value) || isEmptyArray || isEmptyObject;
  }

  /**
   * 对单个文件运行所有验证器
   *
   * @param file - 要验证的文件
   * @returns 验证通过后返回文件
   */
  protected async validate(file: any): Promise<any> {
    for (const validator of this.validators) {
      await this.validateOrThrow(file, validator);
    }
    return file;
  }

  /**
   * 执行单个验证器的验证
   *
   * @param file - 要验证的文件
   * @param validator - 验证器实例
   * @throws 如果验证失败则抛出异常
   */
  private async validateOrThrow(file: any, validator: FileValidator) {
    const isValid = await validator.isValid(file);

    if (!isValid) {
      const errorMessage = validator.buildErrorMessage(file);
      throw this.exceptionFactory(errorMessage);
    }
  }

  /**
   * 获取管道中使用的验证器列表
   *
   * @returns 验证器数组
   */
  getValidators() {
    return this.validators;
  }
}
