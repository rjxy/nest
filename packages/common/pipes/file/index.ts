/**
 * 文件处理管道和验证器模块
 *
 * 本模块提供了用于处理文件上传的管道和验证器，
 * 与 @UploadedFile() 装饰器配合使用。
 *
 * 核心组件：
 * - ParseFilePipe: 文件解析管道，应用一组验证器
 * - ParseFilePipeBuilder: 构建器模式创建 ParseFilePipe
 * - FileTypeValidator: 验证文件 MIME 类型
 * - MaxFileSizeValidator: 验证文件大小
 *
 * @module file
 */

export * from './file-type.validator';
export * from './file-validator.interface';
export * from './max-file-size.validator';
export * from './parse-file-options.interface';
export * from './parse-file.pipe';
export * from './parse-file-pipe.builder';
