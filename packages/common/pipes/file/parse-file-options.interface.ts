import { ErrorHttpStatusCode } from '../../utils/http-error-by-code.util';
import { FileValidator } from './file-validator.interface';

/**
 * ParseFilePipe 的配置选项接口
 *
 * @publicApi
 */
export interface ParseFileOptions {
  /**
   * 文件验证器数组
   * 可以包含 FileTypeValidator、MaxFileSizeValidator 或自定义验证器
   *
   * 示例：
   * ```typescript
   * validators: [
   *   new MaxFileSizeValidator({ maxSize: 1024 * 1024 }),
   *   new FileTypeValidator({ fileType: 'image/png' }),
   * ]
   * ```
   */
  validators?: FileValidator[];

  /**
   * 验证失败时响应的 HTTP 状态码
   * @default HttpStatus.BAD_REQUEST (400)
   */
  errorHttpStatusCode?: ErrorHttpStatusCode;

  /**
   * 自定义异常工厂函数
   * 当验证失败时，该函数返回要抛出的异常对象
   *
   * @param error - 错误消息
   * @returns 要抛出的异常对象
   *
   * 示例：
   * ```typescript
   * exceptionFactory: (error) => new BadRequestException(`文件验证失败: ${error}`)
   * ```
   */
  exceptionFactory?: (error: string) => any;

  /**
   * 是否要求文件参数必须存在
   * @default true
   *
   * 设为 false 时，允许不上传文件（文件参数为空）
   *
   * 示例：
   * ```typescript
   * // 可选的文件上传
   * new ParseFilePipe({ fileIsRequired: false })
   * ```
   */
  fileIsRequired?: boolean;
}
