import { Abstract } from '../abstract.interface';
import { Type } from '../type.interface';
import { DynamicModule } from './dynamic-module.interface';
import { ForwardReference } from './forward-reference.interface';
import { Provider } from './provider.interface';

/**
 * 模块元数据接口定义
 *
 * @description
 * 模块元数据（Module Metadata）用于描述 NestJS 模块的配置信息。
 * 这是 `@Module()` 装饰器接受的配置对象的类型定义。
 *
 * 模块是 NestJS 应用的基本构建块，用于组织和封装相关的功能。
 * 每个 NestJS 应用至少有一个根模块（通常是 AppModule），
 * 并可以包含多个功能模块来组织代码结构。
 *
 * 模块元数据包含四个主要属性：
 * - `imports` - 导入其他模块
 * - `controllers` - 注册控制器
 * - `providers` - 注册提供者
 * - `exports` - 导出提供者供其他模块使用
 *
 * @usageNotes
 *
 * ### 基本模块定义
 *
 * ```typescript
 * import { Module } from '@nestjs/common';
 * import { UserController } from './user.controller';
 * import { UserService } from './user.service';
 * import { UserRepository } from './user.repository';
 *
 * @Module({
 *   controllers: [UserController],
 *   providers: [UserService, UserRepository],
 *   exports: [UserService], // 导出供其他模块使用
 * })
 * export class UserModule {}
 * ```
 *
 * ### 导入其他模块
 *
 * ```typescript
 * import { Module } from '@nestjs/common';
 * import { DatabaseModule } from './database/database.module';
 * import { ConfigModule } from './config/config.module';
 * import { UserModule } from './user/user.module';
 *
 * @Module({
 *   imports: [
 *     // 导入静态模块
 *     UserModule,
 *
 *     // 导入动态模块
 *     ConfigModule.forRoot({
 *       isGlobal: true,
 *     }),
 *
 *     // 导入异步动态模块
 *     DatabaseModule.forRootAsync({
 *       useFactory: (config: ConfigService) => ({
 *         host: config.get('DB_HOST'),
 *       }),
 *       inject: [ConfigService],
 *     }),
 *   ],
 * })
 * export class AppModule {}
 * ```
 *
 * ### 完整的模块配置示例
 *
 * ```typescript
 * import { Module } from '@nestjs/common';
 * import { OrderController } from './order.controller';
 * import { OrderService } from './order.service';
 * import { OrderRepository } from './order.repository';
 * import { PaymentModule } from '../payment/payment.module';
 * import { UserModule } from '../user/user.module';
 *
 * @Module({
 *   // 导入依赖的模块
 *   imports: [
 *     UserModule,      // 导入用户模块以使用 UserService
 *     PaymentModule,   // 导入支付模块以使用 PaymentService
 *   ],
 *
 *   // 注册控制器
 *   controllers: [OrderController],
 *
 *   // 注册提供者
 *   providers: [
 *     OrderService,
 *     OrderRepository,
 *     // 可以使用自定义提供者
 *     {
 *       provide: 'ORDER_CONFIG',
 *       useValue: { maxItems: 100 },
 *     },
 *   ],
 *
 *   // 导出提供者供其他模块使用
 *   exports: [OrderService],
 * })
 * export class OrderModule {}
 * ```
 *
 * ### 使用前向引用处理循环依赖
 *
 * ```typescript
 * import { Module, forwardRef } from '@nestjs/common';
 * import { CatModule } from './cat.module';
 *
 * @Module({
 *   imports: [forwardRef(() => CatModule)], // 解决循环依赖
 * })
 * export class DogModule {}
 * ```
 *
 * @see https://docs.nestjs.com/modules
 * @see DynamicModule
 * @see Provider
 *
 * @publicApi
 */
export interface ModuleMetadata {
  /**
   * 导入的模块列表
   *
   * @description
   * 可选的导入模块列表，这些模块导出的提供者将在当前模块中可用。
   *
   * 支持的导入类型：
   * - `Type<any>` - 静态模块类
   * - `DynamicModule` - 动态模块配置对象
   * - `Promise<DynamicModule>` - 异步动态模块
   * - `ForwardReference` - 前向引用（用于解决循环依赖）
   *
   * @example
   * ```typescript
   * import { Module, forwardRef } from '@nestjs/common';
   * import { ConfigModule } from '@nestjs/config';
   * import { TypeOrmModule } from '@nestjs/typeorm';
   *
   * @Module({
   *   imports: [
   *     // 静态模块
   *     CommonModule,
   *
   *     // 动态模块
   *     ConfigModule.forRoot(),
   *
   *     // 异步动态模块
   *     TypeOrmModule.forRootAsync({
   *       useFactory: async (configService: ConfigService) => ({
   *         type: 'postgres',
   *         host: configService.get('DB_HOST'),
   *       }),
   *       inject: [ConfigService],
   *     }),
   *
   *     // 前向引用
   *     forwardRef(() => CircularModule),
   *   ],
   * })
   * export class AppModule {}
   * ```
   */
  imports?: Array<
    Type<any> | DynamicModule | Promise<DynamicModule> | ForwardReference
  >;

  /**
   * 控制器列表
   *
   * @description
   * 可选的控制器列表，这些控制器将由 NestJS 实例化并注册路由。
   * 控制器负责处理传入的 HTTP 请求并返回响应。
   *
   * @example
   * ```typescript
   * import { Module } from '@nestjs/common';
   * import { UserController } from './user.controller';
   * import { AdminController } from './admin.controller';
   *
   * @Module({
   *   controllers: [
   *     UserController,
   *     AdminController,
   *   ],
   * })
   * export class UserModule {}
   *
   * // 控制器示例
   * @Controller('users')
   * export class UserController {
   *   @Get()
   *   findAll() {
   *     return 'This action returns all users';
   *   }
   *
   *   @Get(':id')
   *   findOne(@Param('id') id: string) {
   *     return `This action returns user #${id}`;
   *   }
   * }
   * ```
   */
  controllers?: Type<any>[];

  /**
   * 提供者列表
   *
   * @description
   * 可选的提供者列表，这些提供者将由 NestJS 注入器实例化，
   * 并且至少可以在当前模块内共享使用。
   *
   * 提供者可以是：
   * - 服务类（使用 `@Injectable()` 装饰）
   * - 自定义提供者（ClassProvider、ValueProvider、FactoryProvider、ExistingProvider）
   *
   * @example
   * ```typescript
   * import { Module } from '@nestjs/common';
   * import { UserService } from './user.service';
   * import { UserRepository } from './user.repository';
   *
   * @Module({
   *   providers: [
   *     // 类提供者（简写形式）
   *     UserService,
   *     UserRepository,
   *
   *     // 值提供者
   *     {
   *       provide: 'API_KEY',
   *       useValue: 'my-secret-api-key',
   *     },
   *
   *     // 工厂提供者
   *     {
   *       provide: 'CONNECTION',
   *       useFactory: (configService: ConfigService) => {
   *         return new DatabaseConnection(configService.get('DB_URL'));
   *       },
   *       inject: [ConfigService],
   *     },
   *
   *     // 类提供者（完整形式）
   *     {
   *       provide: LoggerService,
   *       useClass: process.env.NODE_ENV === 'development'
   *         ? DevLoggerService
   *         : ProdLoggerService,
   *     },
   *
   *     // 别名提供者
   *     {
   *       provide: 'AliasedUserService',
   *       useExisting: UserService,
   *     },
   *   ],
   * })
   * export class UserModule {}
   * ```
   */
  providers?: Provider[];

  /**
   * 导出的提供者列表
   *
   * @description
   * 可选的导出列表，指定当前模块提供的哪些提供者应该在导入此模块的其他模块中可用。
   *
   * 支持的导出类型：
   * - `DynamicModule` - 动态模块
   * - `string` - 字符串令牌
   * - `symbol` - Symbol 令牌
   * - `Provider` - 提供者定义
   * - `ForwardReference` - 前向引用
   * - `Abstract<any>` - 抽象类
   * - `Function` - 函数/类
   *
   * @example
   * ```typescript
   * import { Module } from '@nestjs/common';
   * import { UserService } from './user.service';
   * import { UserRepository } from './user.repository';
   *
   * @Module({
   *   providers: [UserService, UserRepository],
   *   exports: [
   *     // 导出类提供者
   *     UserService,
   *
   *     // 导出字符串令牌
   *     'DATABASE_CONNECTION',
   *
   *     // 导出整个模块（重新导出）
   *     ConfigModule,
   *
   *     // 导出自定义提供者
   *     {
   *       provide: 'CUSTOM_TOKEN',
   *       useValue: { key: 'value' },
   *     },
   *   ],
   * })
   * export class UserModule {}
   *
   * // 在其他模块中使用导出的提供者
   * @Module({
   *   imports: [UserModule],
   * })
   * export class OrderModule {
   *   // 现在可以在 OrderModule 中注入 UserService
   * }
   *
   * @Injectable()
   * export class OrderService {
   *   constructor(private userService: UserService) {
   *     // UserService 来自 UserModule 的导出
   *   }
   * }
   * ```
   */
  exports?: Array<
    | DynamicModule
    | string
    | symbol
    | Provider
    | ForwardReference
    | Abstract<any>
    | Function
  >;
}
