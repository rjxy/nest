/**
 * @module @nestjs/core/errors/exceptions/unknown-module.exception
 * @description 未知模块异常 - 当请求的模块不存在于当前上下文时抛出
 *
 * UnknownModuleException 在使用 app.select() 或 moduleRef.select()
 * 方法选择一个不存在的模块时被抛出。
 *
 * @remarks
 * 模块选择机制：
 * - select() 方法用于获取特定模块的上下文
 * - 只能选择在应用模块树中存在的模块
 * - 选择的模块必须通过 imports 链与根模块连接
 *
 * @example 错误用法
 * ```typescript
 * import { NestFactory } from '@nestjs/core';
 *
 * @Module({
 *   imports: [], // UserModule 未被导入
 * })
 * class AppModule {}
 *
 * async function bootstrap() {
 *   const app = await NestFactory.create(AppModule);
 *
 *   // ❌ 错误: 尝试选择未导入的模块
 *   const userModule = app.select(UserModule);
 *   // 抛出: UnknownModuleException
 *   // "Nest could not select the given module ("UserModule" does not
 *   //  exist in current context)."
 * }
 * ```
 *
 * @example 正确用法
 * ```typescript
 * @Module({
 *   imports: [UserModule], // 正确导入
 * })
 * class AppModule {}
 *
 * async function bootstrap() {
 *   const app = await NestFactory.create(AppModule);
 *
 *   // ✅ 正确: 选择已导入的模块
 *   const userModule = app.select(UserModule);
 *   const userService = userModule.get(UserService);
 * }
 * ```
 */
import { RuntimeException } from './runtime.exception';

/**
 * 未知模块异常类
 *
 * 当尝试选择一个不在当前应用上下文中的模块时抛出。
 *
 * @extends RuntimeException
 *
 * @remarks
 * 为什么需要 select()？
 * - 获取特定模块中的提供者（即使它们未被导出）
 * - 在模块边界之外访问服务
 * - 用于测试场景中隔离模块
 *
 * @example 使用 select() 访问模块内部服务
 * ```typescript
 * @Injectable()
 * class InternalService {
 *   getData() { return 'internal data'; }
 * }
 *
 * @Module({
 *   providers: [InternalService], // 未导出
 * })
 * class InternalModule {}
 *
 * @Module({
 *   imports: [InternalModule],
 * })
 * class AppModule {}
 *
 * async function bootstrap() {
 *   const app = await NestFactory.create(AppModule);
 *
 *   // 使用 select() 访问未导出的服务
 *   const internalService = app
 *     .select(InternalModule)
 *     .get(InternalService);
 *
 *   console.log(internalService.getData());
 * }
 * ```
 *
 * @example 在测试中使用 select()
 * ```typescript
 * describe('UserService', () => {
 *   let userService: UserService;
 *   let app: INestApplication;
 *
 *   beforeAll(async () => {
 *     const moduleRef = await Test.createTestingModule({
 *       imports: [AppModule],
 *     }).compile();
 *
 *     app = moduleRef.createNestApplication();
 *     await app.init();
 *
 *     // 从特定模块获取服务
 *     userService = app.select(UserModule).get(UserService);
 *   });
 *
 *   it('should be defined', () => {
 *     expect(userService).toBeDefined();
 *   });
 * });
 * ```
 *
 * @example 模块选择链
 * ```typescript
 * @Module({
 *   providers: [DatabaseService],
 *   exports: [DatabaseService],
 * })
 * class DatabaseModule {}
 *
 * @Module({
 *   imports: [DatabaseModule],
 *   providers: [UserRepository],
 *   exports: [UserRepository],
 * })
 * class UserModule {}
 *
 * @Module({
 *   imports: [UserModule],
 * })
 * class AppModule {}
 *
 * async function bootstrap() {
 *   const app = await NestFactory.create(AppModule);
 *
 *   // 可以选择导入链上的任何模块
 *   const dbService = app.select(DatabaseModule).get(DatabaseService);
 *   const userRepo = app.select(UserModule).get(UserRepository);
 * }
 * ```
 */
export class UnknownModuleException extends RuntimeException {
  /**
   * 创建未知模块异常实例
   *
   * @param moduleName - 未找到的模块名称
   *
   * @example
   * ```typescript
   * throw new UnknownModuleException('UserModule');
   * throw new UnknownModuleException(); // 无模块名称时使用 'it'
   * ```
   */
  constructor(moduleName?: string) {
    super(
      `Nest could not select the given module (${
        moduleName ? `"${moduleName}"` : 'it'
      } does not exist in current context).`,
    );
  }
}
