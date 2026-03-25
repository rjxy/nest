/**
 * IFile - 文件接口
 *
 * 定义文件验证器所需的最小文件属性接口。
 * 实际使用中，文件对象通常会包含更多属性（如 Express.Multer.File）。
 *
 * 使用场景：
 * - 作为文件验证器的类型约束
 * - 定义自定义文件验证器时的文件参数类型
 *
 * Express.Multer.File 的完整属性（供参考）：
 * ```typescript
 * interface MulterFile {
 *   fieldname: string;     // 表单字段名
 *   originalname: string;  // 原始文件名
 *   encoding: string;      // 编码类型
 *   mimetype: string;      // MIME 类型
 *   size: number;          // 文件大小（字节）
 *   destination: string;   // 保存目录（diskStorage）
 *   filename: string;      // 保存的文件名（diskStorage）
 *   path: string;          // 完整文件路径（diskStorage）
 *   buffer: Buffer;        // 文件内容（memoryStorage）
 * }
 * ```
 */
export interface IFile {
  /**
   * 文件的 MIME 类型
   *
   * 例如：
   * - 'image/png'
   * - 'image/jpeg'
   * - 'application/pdf'
   * - 'text/plain'
   */
  mimetype: string;

  /**
   * 文件大小（单位：字节）
   */
  size: number;

  /**
   * 文件内容缓冲区
   *
   * 当使用 memoryStorage 时可用。
   * 用于文件类型的魔数检测。
   */
  buffer?: Buffer;
}
