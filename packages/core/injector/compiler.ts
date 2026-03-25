/**
 * 模块编译器模块
 *
 * 该模块负责编译和处理 NestJS 模块定义。
 * ModuleCompiler 将各种形式的模块定义（类、动态模块、前向引用）统一编译为标准的 ModuleFactory 格式。
 *
 * 核心概念：
 * - 静态模块：使用 @Module() 装饰器定义的普通模块类
 * - 动态模块：通过 forRoot/forFeature 等静态方法返回的模块配置
 * - 前向引用：使用 forwardRef() 解决循环依赖的模块引用
 *
 * 编译流程：
 * 1. 接收模块定义（可能是 Promise）
 * 2. 提取模块类型和动态元数据
 * 3. 生成唯一的模块令牌
 * 4. 返回统一的 ModuleFactory 对象
 *
 * @example
 * ```typescript
 * // 编译静态模块
 * const factory = await compiler.compile(UserModule);
 * // factory = { type: UserModule, token: 'UserModule_xxx', dynamicMetadata: undefined }
 *
 * // 编译动态模块
 * const factory = await compiler.compile(ConfigModule.forRoot({ isGlobal: true }));
 * // factory = { type: ConfigModule, token: 'ConfigModule_xxx', dynamicMetadata: { isGlobal: true } }
 * ```
 *
 * @module
 */

import {
  DynamicModule,
  ForwardReference,
  Type,
} from '@nestjs/common/interfaces';
import { ModuleOpaqueKeyFactory } from './opaque-key-factory/interfaces/module-opaque-key-factory.interface';

/**
 * 模块工厂接口
 *
 * 表示编译后的模块的标准格式
 *
 * @example
 * ```typescript
 * const moduleFactory: ModuleFactory = {
 *   type: UserModule,
 *   token: 'UserModule_abc123',
 *   dynamicMetadata: {
 *     imports: [DatabaseModule],
 *     providers: [UserService],
 *     exports: [UserService]
 *   }
 * };
 * ```
 */
export interface ModuleFactory {
  /** 模块类类型 */
  type: Type<any>;
  /** 模块的唯一标识令牌 */
  token: string;
  /** 动态模块的元数据（静态模块为 undefined） */
  dynamicMetadata?: Partial<DynamicModule>;
}

/**
 * 模块编译器类
 *
 * 负责将各种形式的模块定义编译为统一的 ModuleFactory 格式。
 * 使用 ModuleOpaqueKeyFactory 为每个模块生成唯一标识符。
 *
 * 支持的模块定义形式：
 * - Type<any>: 静态模块类
 * - DynamicModule: 动态模块配置对象
 * - ForwardReference: 前向引用（用于解决循环依赖）
 * - Promise<DynamicModule>: 异步动态模块
 *
 * @example
 * ```typescript
 * // 创建编译器
 * const keyFactory = new DeepHashedModuleOpaqueKeyFactory();
 * const compiler = new ModuleCompiler(keyFactory);
 *
 * // 编译各种类型的模块
 * const staticModule = await compiler.compile(AppModule);
 * const dynamicModule = await compiler.compile(ConfigModule.forRoot({}));
 * const forwardRef = await compiler.compile(forwardRef(() => CircularModule));
 * ```
 */
export class ModuleCompiler {
  /**
   * 构造函数
   *
   * @param _moduleOpaqueKeyFactory - 模块不透明键工厂，用于生成模块唯一标识符
   */
  constructor(
    private readonly _moduleOpaqueKeyFactory: ModuleOpaqueKeyFactory,
  ) {}

  /**
   * 获取模块不透明键工厂
   *
   * @returns 模块不透明键工厂实例
   */
  get moduleOpaqueKeyFactory(): ModuleOpaqueKeyFactory {
    return this._moduleOpaqueKeyFactory;
  }

  /**
   * 编译模块
   *
   * 将任意形式的模块定义编译为统一的 ModuleFactory 格式。
   *
   * 编译步骤：
   * 1. 等待 Promise 解析（如果是异步模块）
   * 2. 提取模块类型和动态元数据
   * 3. 根据是否有动态元数据，使用不同策略生成令牌
   *
   * @param moduleClsOrDynamic - 模块类、动态模块、前向引用或 Promise
   * @returns Promise<ModuleFactory> 编译后的模块工厂
   *
   * @example
   * ```typescript
   * // 静态模块
   * const result = await compiler.compile(UserModule);
   * console.log(result.type); // UserModule
   * console.log(result.dynamicMetadata); // undefined
   *
   * // 动态模块
   * const result = await compiler.compile({
   *   module: ConfigModule,
   *   providers: [{ provide: 'CONFIG', useValue: config }],
   *   global: true
   * });
   * console.log(result.type); // ConfigModule
   * console.log(result.dynamicMetadata); // { providers: [...], global: true }
   *
   * // 异步动态模块
   * const result = await compiler.compile(DatabaseModule.forRootAsync({
   *   useFactory: async () => ({ host: 'localhost' })
   * }));
   * ```
   */
  public async compile(
    moduleClsOrDynamic:
      | Type
      | DynamicModule
      | ForwardReference
      | Promise<DynamicModule>,
  ): Promise<ModuleFactory> {
    // 等待异步模块解析
    moduleClsOrDynamic = await moduleClsOrDynamic;

    // 提取模块类型和动态元数据
    const { type, dynamicMetadata } = this.extractMetadata(moduleClsOrDynamic);

    // 根据模块类型生成唯一令牌
    // 动态模块和静态模块使用不同的令牌生成策略
    const token = dynamicMetadata
      ? this._moduleOpaqueKeyFactory.createForDynamic(
          type,
          dynamicMetadata,
          moduleClsOrDynamic as DynamicModule | ForwardReference,
        )
      : this._moduleOpaqueKeyFactory.createForStatic(
          type,
          moduleClsOrDynamic as Type,
        );

    return { type, dynamicMetadata, token };
  }

  /**
   * 提取模块元数据
   *
   * 从模块定义中提取模块类型和动态元数据。
   *
   * 处理逻辑：
   * - 动态模块：提取 module 属性作为类型，其余属性作为动态元数据
   * - 前向引用：调用 forwardRef() 获取实际模块类
   * - 静态模块：直接使用模块类，无动态元数据
   *
   * @param moduleClsOrDynamic - 模块定义
   * @returns 包含类型和动态元数据的对象
   *
   * @example
   * ```typescript
   * // 静态模块
   * const { type, dynamicMetadata } = compiler.extractMetadata(AppModule);
   * // type = AppModule, dynamicMetadata = undefined
   *
   * // 动态模块
   * const dynamicDef = {
   *   module: ConfigModule,
   *   providers: [ConfigService],
   *   exports: [ConfigService]
   * };
   * const { type, dynamicMetadata } = compiler.extractMetadata(dynamicDef);
   * // type = ConfigModule
   * // dynamicMetadata = { providers: [ConfigService], exports: [ConfigService] }
   *
   * // 前向引用
   * const ref = forwardRef(() => CircularModule);
   * const { type, dynamicMetadata } = compiler.extractMetadata(ref);
   * // type = CircularModule, dynamicMetadata = undefined
   * ```
   */
  public extractMetadata(
    moduleClsOrDynamic: Type | ForwardReference | DynamicModule,
  ): {
    type: Type;
    dynamicMetadata: Omit<DynamicModule, 'module'> | undefined;
  } {
    // 如果不是动态模块，则为静态模块或前向引用
    if (!this.isDynamicModule(moduleClsOrDynamic)) {
      return {
        // 如果是前向引用，调用 forwardRef() 获取实际类型
        type: (moduleClsOrDynamic as ForwardReference)?.forwardRef
          ? (moduleClsOrDynamic as ForwardReference).forwardRef()
          : moduleClsOrDynamic,
        dynamicMetadata: undefined,
      };
    }

    // 动态模块：解构出 module 属性作为类型，其余作为动态元数据
    const { module: type, ...dynamicMetadata } = moduleClsOrDynamic;
    return { type, dynamicMetadata };
  }

  /**
   * 判断是否为动态模块
   *
   * 通过检查是否存在 module 属性来判断。
   * 动态模块必须包含 module 属性指向模块类。
   *
   * @param moduleClsOrDynamic - 模块定义
   * @returns 是否为动态模块
   *
   * @example
   * ```typescript
   * // 动态模块
   * compiler.isDynamicModule({ module: ConfigModule, global: true }); // true
   *
   * // 静态模块
   * compiler.isDynamicModule(AppModule); // false
   *
   * // 前向引用
   * compiler.isDynamicModule(forwardRef(() => Module)); // false
   * ```
   */
  public isDynamicModule(
    moduleClsOrDynamic: Type | DynamicModule | ForwardReference,
  ): moduleClsOrDynamic is DynamicModule {
    return !!(moduleClsOrDynamic as DynamicModule).module;
  }
}
