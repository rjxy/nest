/**
 * @fileoverview Module 模块装饰器
 *
 * @Module() 是 NestJS 最核心的装饰器之一，用于组织应用程序的架构。
 * 每个 NestJS 应用至少有一个模块（根模块），大型应用由多个模块组成。
 *
 * 核心概念:
 * - 模块（Module）: 组织代码的基本单元，将相关功能封装在一起
 * - 模块树: 模块之间的依赖关系形成树状结构
 * - 作用域: 控制器和提供者的可见性由其所属模块决定
 * - 封装: 模块默认是封闭的，需要显式导出才能被其他模块使用
 *
 * 模块元数据:
 * - imports: 导入其他模块，使其导出的提供者在当前模块可用
 * - controllers: 声明当前模块的控制器
 * - providers: 声明当前模块的提供者（服务）
 * - exports: 导出提供者，使其在导入本模块的其他模块中可用
 */

import { ModuleMetadata } from '../../interfaces/modules/module-metadata.interface';
import { validateModuleKeys } from '../../utils/validate-module-keys.util';

/**
 * @Module() 装饰器
 *
 * 将类标记为 NestJS 模块。
 * 模块用于组织应用程序结构，定义控制器、提供者及其依赖关系。
 *
 * 模块配置属性:
 * - imports: 导入的模块列表
 * - controllers: 控制器列表
 * - providers: 提供者（服务）列表
 * - exports: 导出的提供者列表
 *
 * @param metadata 模块配置元数据
 * @returns ClassDecorator 类装饰器
 *
 * @example
 * ```typescript
 * // 场景1: 基本模块结构
 *
 * // cats.service.ts
 * @Injectable()
 * export class CatsService {
 *   findAll(): Cat[] {
 *     return [];
 *   }
 * }
 *
 * // cats.controller.ts
 * @Controller('cats')
 * export class CatsController {
 *   constructor(private readonly catsService: CatsService) {}
 *
 *   @Get()
 *   findAll(): Cat[] {
 *     return this.catsService.findAll();
 *   }
 * }
 *
 * // cats.module.ts
 * @Module({
 *   controllers: [CatsController],  // 声明控制器
 *   providers: [CatsService],       // 声明服务
 *   exports: [CatsService],         // 导出服务，供其他模块使用
 * })
 * export class CatsModule {}
 * ```
 *
 * @example
 * ```typescript
 * // 场景2: 导入其他模块
 *
 * // 数据库模块
 * @Module({
 *   providers: [DatabaseService],
 *   exports: [DatabaseService],
 * })
 * export class DatabaseModule {}
 *
 * // 用户模块 - 导入数据库模块
 * @Module({
 *   imports: [DatabaseModule],      // 导入后可使用 DatabaseService
 *   controllers: [UsersController],
 *   providers: [UsersService],
 * })
 * export class UsersModule {}
 *
 * // UsersService 可以注入 DatabaseService
 * @Injectable()
 * export class UsersService {
 *   constructor(private readonly databaseService: DatabaseService) {}
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 场景3: 根模块（AppModule）
 *
 * @Module({
 *   imports: [
 *     ConfigModule.forRoot(),       // 配置模块
 *     DatabaseModule,               // 数据库模块
 *     UsersModule,                  // 用户模块
 *     CatsModule,                   // 猫咪模块
 *     AuthModule,                   // 认证模块
 *   ],
 *   controllers: [AppController],   // 根控制器（可选）
 *   providers: [AppService],        // 根服务（可选）
 * })
 * export class AppModule {}
 *
 * // main.ts
 * async function bootstrap() {
 *   const app = await NestFactory.create(AppModule);
 *   await app.listen(3000);
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 场景4: 自定义提供者
 *
 * @Module({
 *   providers: [
 *     // 类提供者（标准方式）
 *     UsersService,
 *
 *     // 值提供者
 *     {
 *       provide: 'CONFIG',
 *       useValue: { apiKey: 'xxx', timeout: 5000 },
 *     },
 *
 *     // 工厂提供者
 *     {
 *       provide: 'ASYNC_CONNECTION',
 *       useFactory: async (configService: ConfigService) => {
 *         const options = configService.get('database');
 *         return createConnection(options);
 *       },
 *       inject: [ConfigService],
 *     },
 *
 *     // 别名提供者
 *     {
 *       provide: 'AliasedService',
 *       useExisting: UsersService,
 *     },
 *   ],
 *   exports: ['CONFIG', 'ASYNC_CONNECTION'],
 * })
 * export class CoreModule {}
 * ```
 *
 * @example
 * ```typescript
 * // 场景5: 动态模块
 *
 * @Module({})
 * export class ConfigModule {
 *   static forRoot(options: ConfigModuleOptions): DynamicModule {
 *     return {
 *       module: ConfigModule,
 *       global: true,  // 可选：设为全局模块
 *       providers: [
 *         {
 *           provide: CONFIG_OPTIONS,
 *           useValue: options,
 *         },
 *         ConfigService,
 *       ],
 *       exports: [ConfigService],
 *     };
 *   }
 *
 *   static forFeature(configKey: string): DynamicModule {
 *     return {
 *       module: ConfigModule,
 *       providers: [
 *         {
 *           provide: `CONFIG_${configKey}`,
 *           useFactory: (configService: ConfigService) => {
 *             return configService.get(configKey);
 *           },
 *           inject: [ConfigService],
 *         },
 *       ],
 *       exports: [`CONFIG_${configKey}`],
 *     };
 *   }
 * }
 *
 * // 使用
 * @Module({
 *   imports: [
 *     ConfigModule.forRoot({ envFilePath: '.env' }),
 *     ConfigModule.forFeature('database'),
 *   ],
 * })
 * export class AppModule {}
 * ```
 *
 * @example
 * ```typescript
 * // 场景6: 模块重新导出
 *
 * // 核心模块 - 聚合并重新导出常用模块
 * @Module({
 *   imports: [
 *     CommonModule,
 *     ConfigModule,
 *     LoggerModule,
 *   ],
 *   exports: [
 *     CommonModule,   // 重新导出整个模块
 *     ConfigModule,
 *     LoggerModule,
 *   ],
 * })
 * export class CoreModule {}
 *
 * // 其他模块只需导入 CoreModule 就能使用所有核心功能
 * @Module({
 *   imports: [CoreModule],
 * })
 * export class FeatureModule {}
 * ```
 *
 * @example
 * ```typescript
 * // 场景7: 循环依赖处理
 *
 * // 使用 forwardRef 解决循环导入
 * @Module({
 *   imports: [forwardRef(() => CatsModule)],
 *   providers: [DogsService],
 *   exports: [DogsService],
 * })
 * export class DogsModule {}
 *
 * @Module({
 *   imports: [forwardRef(() => DogsModule)],
 *   providers: [CatsService],
 *   exports: [CatsService],
 * })
 * export class CatsModule {}
 * ```
 */
export function Module(metadata: ModuleMetadata): ClassDecorator {
  // 获取配置对象的所有键
  const propsKeys = Object.keys(metadata);

  // 验证模块配置键的有效性
  // 只允许 imports、controllers、providers、exports 四个属性
  validateModuleKeys(propsKeys);

  return (target: Function) => {
    // 遍历所有配置属性，将每个属性存储为独立的元数据
    // 例如：Reflect.defineMetadata('imports', [...], target)
    for (const property in metadata) {
      if (Object.hasOwnProperty.call(metadata, property)) {
        Reflect.defineMetadata(property, (metadata as any)[property], target);
      }
    }
  };
}
