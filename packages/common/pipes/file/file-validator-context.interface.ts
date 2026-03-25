import { IFile } from './interfaces';

/**
 * 文件验证器上下文类型
 *
 * 用于在动态错误消息生成函数中提供文件信息和验证器配置。
 * 这允许创建包含具体文件详情的自定义错误消息。
 *
 * @typeParam TConfig - 验证器配置类型（不含 errorMessage）
 *
 * 使用示例：
 * ```typescript
 * const validator = new FileTypeValidator({
 *   fileType: 'image/png',
 *   errorMessage: (ctx: FileValidatorContext<{ fileType: string | RegExp }>) =>
 *     `上传的文件类型是 ${ctx.file?.mimetype}，但只接受 ${ctx.config.fileType}`,
 * });
 * ```
 */
export type FileValidatorContext<TConfig> = {
  /**
   * 当前验证的文件对象
   * 可能为 undefined（当文件未提供时）
   */
  file?: IFile;

  /**
   * 验证器的配置选项（不含 errorMessage 属性）
   */
  config: TConfig;
};
