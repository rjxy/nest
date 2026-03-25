/**
 * REPL 上下文管理器
 *
 * ReplContext 是 NestJS REPL 的核心类，负责：
 * 1. 收集和管理应用中所有模块、provider、controller 的引用
 * 2. 注册内置 REPL 函数（get、resolve、select、debug、methods、help）
 * 3. 构建 REPL 全局作用域，支持自动补全功能
 * 4. 维护调试注册表，用于 debug() 命令展示模块结构
 */

import {
  INestApplicationContext,
  InjectionToken,
  Logger,
} from '@nestjs/common';
import { ApplicationConfig } from '../application-config';
import { ModuleRef, NestContainer } from '../injector';
import { InternalCoreModule } from '../injector/internal-core-module/internal-core-module';
import { Module } from '../injector/module';
import {
  DebugReplFn,
  GetReplFn,
  HelpReplFn,
  MethodsReplFn,
  ResolveReplFn,
  SelectReplFn,
} from './native-functions';
import { ReplFunction } from './repl-function';
import type { ReplFunctionClass } from './repl.interfaces';

/**
 * 模块键类型 - 用于在调试注册表中标识模块
 */
type ModuleKey = string;

/**
 * 模块调试条目
 *
 * 存储单个模块中的控制器和提供者信息，用于 debug() 命令展示
 */
export type ModuleDebugEntry = {
  /** 模块中所有控制器的映射：名称 -> 注入令牌 */
  controllers: Record<string, InjectionToken>;
  /** 模块中所有提供者的映射：名称 -> 注入令牌 */
  providers: Record<string, InjectionToken>;
};

/**
 * REPL 作用域类型 - 存储所有可在 REPL 中访问的变量和函数
 */
type ReplScope = Record<string, any>;

/**
 * REPL 上下文类
 *
 * 管理 REPL 环境的核心状态，包括：
 * - 全局作用域（globalScope）：所有可访问的变量和函数
 * - 调试注册表（debugRegistry）：模块结构信息
 * - 原生函数（nativeFunctions）：内置的 REPL 辅助函数
 *
 * 使用示例：
 * ```typescript
 * const app = await NestFactory.createApplicationContext(AppModule);
 * const replContext = new ReplContext(app);
 *
 * // 访问全局作用域中的 provider
 * console.log(replContext.globalScope.UserService);
 *
 * // 使用内置函数
 * const getFunction = replContext.nativeFunctions.get('get');
 * const userService = getFunction.action(UserService);
 * ```
 */
export class ReplContext {
  /**
   * REPL 专用日志器
   */
  public readonly logger = new Logger(ReplContext.name);

  /**
   * 调试注册表
   *
   * 存储所有模块及其 controller/provider 信息，结构如下：
   * {
   *   'AppModule': {
   *     controllers: { 'AppController': AppController },
   *     providers: { 'AppService': AppService }
   *   },
   *   'UsersModule': {
   *     controllers: { 'UsersController': UsersController },
   *     providers: { 'UsersService': UsersService }
   *   }
   * }
   */
  public debugRegistry: Record<ModuleKey, ModuleDebugEntry> = {};

  /**
   * 全局作用域
   *
   * 包含所有可在 REPL 中直接访问的变量：
   * - 所有模块类引用（如 AppModule、UsersModule）
   * - 所有 provider 类引用（如 UserService、CatsService）
   * - 所有 controller 类引用（如 AppController）
   * - 所有内置函数（get、resolve、select、debug、methods、help）
   *
   * 使用 Object.create(null) 创建，避免原型链污染
   */
  public readonly globalScope: ReplScope = Object.create(null);

  /**
   * 原生函数注册表
   *
   * 存储所有内置 REPL 函数的实例，键为函数名
   * 包含主函数名和别名（如 'get' 和 '$'）
   */
  public readonly nativeFunctions = new Map<
    string,
    InstanceType<ReplFunctionClass>
  >();

  /**
   * NestJS 依赖注入容器引用
   * @private
   */
  private readonly container: NestContainer;

  /**
   * 创建 REPL 上下文实例
   *
   * @param app - NestJS 应用上下文实例
   * @param nativeFunctionsClassRefs - 额外的自定义 REPL 函数类（可选）
   *
   * 构造过程：
   * 1. 获取应用的依赖注入容器
   * 2. 初始化上下文（收集模块、provider、controller 信息）
   * 3. 注册内置函数和自定义函数
   *
   * 扩展示例 - 添加自定义 REPL 函数：
   * ```typescript
   * class CustomReplFn extends ReplFunction {
   *   public fnDefinition = {
   *     name: 'custom',
   *     description: '自定义函数',
   *     signature: '() => void'
   *   };
   *
   *   action() {
   *     console.log('Hello from custom function!');
   *   }
   * }
   *
   * const replContext = new ReplContext(app, [CustomReplFn]);
   * // 现在可以在 REPL 中使用: custom()
   * ```
   */
  constructor(
    public readonly app: INestApplicationContext,
    nativeFunctionsClassRefs?: ReplFunctionClass[],
  ) {
    // 获取容器引用（container 是私有属性，需要使用 any 绕过类型检查）
    this.container = (app as any).container;

    // 初始化上下文：收集模块信息、构建全局作用域
    this.initializeContext();

    // 注册内置函数和自定义函数
    this.initializeNativeFunctions(nativeFunctionsClassRefs || []);
  }

  /**
   * 向标准输出写入文本
   *
   * 用于 REPL 函数输出信息到控制台
   *
   * @param text - 要输出的文本
   */
  public writeToStdout(text: string) {
    process.stdout.write(text);
  }

  /**
   * 初始化 REPL 上下文
   *
   * 遍历所有已注册的模块，收集其中的 provider 和 controller，
   * 并将它们注册到全局作用域和调试注册表中。
   *
   * @private
   */
  private initializeContext() {
    const modules = this.container.getModules();

    modules.forEach(moduleRef => {
      let moduleName = moduleRef.metatype.name;

      // 跳过内部核心模块
      if (moduleName === InternalCoreModule.name) {
        return;
      }

      // 处理同名模块：添加 token 后缀区分
      if (this.globalScope[moduleName]) {
        moduleName += ` (${moduleRef.token})`;
      }

      // 收集模块中的 provider 和 controller
      this.introspectCollection(moduleRef, moduleName, 'providers');
      this.introspectCollection(moduleRef, moduleName, 'controllers');

      // 将模块类本身注册到全局作用域，支持 REPL 自动补全
      Object.defineProperty(this.globalScope, moduleName, {
        value: moduleRef.metatype,
        configurable: false,
        enumerable: true, // 可枚举，使其出现在自动补全中
      });
    });
  }

  /**
   * 内省模块集合（providers 或 controllers）
   *
   * 遍历模块中的 provider 或 controller 集合，将每个项目：
   * 1. 注册到全局作用域（供 REPL 直接访问和自动补全）
   * 2. 添加到调试注册表（供 debug() 命令使用）
   *
   * @param moduleRef - 模块引用
   * @param moduleKey - 模块在调试注册表中的键
   * @param collection - 要内省的集合类型：'providers' 或 'controllers'
   * @private
   */
  private introspectCollection(
    moduleRef: Module,
    moduleKey: ModuleKey,
    collection: keyof ModuleDebugEntry,
  ) {
    const moduleDebugEntry = {};

    moduleRef[collection].forEach(({ token }) => {
      const stringifiedToken = this.stringifyToken(token);

      // 跳过 ApplicationConfig 和模块自身
      if (
        stringifiedToken === ApplicationConfig.name ||
        stringifiedToken === moduleRef.metatype.name
      ) {
        return;
      }

      // 注册到全局作用域（如果尚未注册）
      if (!this.globalScope[stringifiedToken]) {
        Object.defineProperty(this.globalScope, stringifiedToken, {
          value: token,
          configurable: false,
          enumerable: true,
        });
      }

      // 跳过 ModuleRef（内部使用）
      if (stringifiedToken === ModuleRef.name) {
        return;
      }

      // 添加到调试注册表
      moduleDebugEntry[stringifiedToken] = token;
    });

    // 更新调试注册表
    this.debugRegistry[moduleKey] = {
      ...this.debugRegistry?.[moduleKey],
      [collection]: moduleDebugEntry,
    };
  }

  /**
   * 将注入令牌转换为字符串
   *
   * 处理不同类型的注入令牌：
   * - 字符串令牌：添加引号（如 "CONFIG_TOKEN"）
   * - 类/函数令牌：返回名称（如 UserService）
   * - Symbol 令牌：转换为字符串表示
   *
   * @param token - 注入令牌
   * @returns 字符串形式的令牌
   * @private
   */
  private stringifyToken(token: unknown): string {
    return typeof token !== 'string'
      ? typeof token === 'function'
        ? token.name
        : (token?.toString() as string)
      : `"${token}"`;
  }

  /**
   * 添加原生函数到 REPL 上下文
   *
   * 实例化函数类，并处理函数别名（如 get 的别名 $）
   *
   * @param NativeFunctionRef - REPL 函数类引用
   * @returns 创建的函数实例数组（包含主函数和别名函数）
   * @private
   */
  private addNativeFunction(
    NativeFunctionRef: ReplFunctionClass,
  ): InstanceType<ReplFunctionClass>[] {
    const nativeFunction = new NativeFunctionRef(this);
    const nativeFunctions = [nativeFunction];

    // 注册主函数
    this.nativeFunctions.set(nativeFunction.fnDefinition.name, nativeFunction);

    // 处理别名：为每个别名创建一个引用同一实例的副本
    nativeFunction.fnDefinition.aliases?.forEach(aliasName => {
      const aliasNativeFunction: InstanceType<ReplFunctionClass> =
        Object.create(nativeFunction);
      aliasNativeFunction.fnDefinition = {
        name: aliasName,
        description: aliasNativeFunction.fnDefinition.description,
        signature: aliasNativeFunction.fnDefinition.signature,
      };
      this.nativeFunctions.set(aliasName, aliasNativeFunction);
      nativeFunctions.push(aliasNativeFunction);
    });

    return nativeFunctions;
  }

  /**
   * 将函数注册到全局作用域
   *
   * 使函数可在 REPL 中直接调用，并添加 .help getter
   *
   * @param nativeFunction - REPL 函数实例
   * @private
   */
  private registerFunctionIntoGlobalScope(
    nativeFunction: InstanceType<ReplFunctionClass>,
  ) {
    // 绑定函数到 REPL 上下文，确保 this 指向正确
    this.globalScope[nativeFunction.fnDefinition.name] =
      nativeFunction.action.bind(nativeFunction);

    // 为函数添加 .help getter，调用时显示帮助信息
    // 例如: get.help 会显示 get 函数的使用说明
    const functionBoundRef: ReplFunction['action'] =
      this.globalScope[nativeFunction.fnDefinition.name];
    Object.defineProperty(functionBoundRef, 'help', {
      enumerable: false,
      configurable: false,
      get: () =>
        // 动态构建帮助信息（因为不常调用，所以延迟生成）
        this.writeToStdout(nativeFunction.makeHelpMessage()),
    });
  }

  /**
   * 初始化所有原生函数
   *
   * 注册内置的 REPL 函数和用户自定义的函数
   *
   * @param nativeFunctionsClassRefs - 用户自定义的 REPL 函数类数组
   * @private
   */
  private initializeNativeFunctions(
    nativeFunctionsClassRefs: ReplFunctionClass[],
  ): void {
    // 内置 REPL 函数列表
    const builtInFunctionsClassRefs: ReplFunctionClass[] = [
      HelpReplFn, // help() - 显示所有可用命令
      GetReplFn, // get() / $() - 获取 provider 实例
      ResolveReplFn, // resolve() - 解析瞬态/请求作用域实例
      SelectReplFn, // select() - 选择特定模块上下文
      DebugReplFn, // debug() - 显示模块结构
      MethodsReplFn, // methods() - 显示类的公共方法
    ];

    // 合并内置函数和自定义函数，逐一注册
    builtInFunctionsClassRefs
      .concat(nativeFunctionsClassRefs)
      .forEach(NativeFunction => {
        const nativeFunctions = this.addNativeFunction(NativeFunction);
        nativeFunctions.forEach(nativeFunction => {
          this.registerFunctionIntoGlobalScope(nativeFunction);
        });
      });
  }
}
