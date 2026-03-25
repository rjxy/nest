/**
 * @module @nestjs/core/errors/messages
 * @description 错误消息模块 - 提供 NestJS 框架内部使用的各种错误消息生成函数
 *
 * 本模块包含了 NestJS 依赖注入系统、模块系统、中间件系统等核心功能的错误消息定义。
 * 这些消息用于在运行时向开发者提供清晰、有用的错误信息和潜在解决方案。
 *
 * @example 常见错误场景
 * ```typescript
 * // 1. 依赖未找到错误
 * @Injectable()
 * class UserService {
 *   constructor(private readonly unknownService: UnknownService) {} // 抛出 UNKNOWN_DEPENDENCIES_MESSAGE
 * }
 *
 * // 2. 循环依赖错误
 * @Injectable()
 * class ServiceA {
 *   constructor(@Inject(forwardRef(() => ServiceB)) private b: ServiceB) {}
 * }
 *
 * // 3. 模块导入错误
 * @Module({
 *   imports: [undefined], // 抛出 UNDEFINED_MODULE_MESSAGE
 * })
 * class AppModule {}
 * ```
 */
import type { DynamicModule, ForwardReference, Type } from '@nestjs/common';
import { isNil, isSymbol } from '@nestjs/common/utils/shared.utils';
import {
  InjectorDependency,
  InjectorDependencyContext,
} from '../injector/injector';
import { Module } from '../injector/module';

/**
 * 获取实例的名称
 *
 * 该函数用于从不同类型的实例中提取名称字符串，支持以下类型：
 * - ForwardReference: 前向引用，通过 forwardRef() 创建
 * - DynamicModule: 动态模块，包含 module 属性
 * - Type: 普通类，直接读取 name 属性
 *
 * @param instance - 需要获取名称的实例
 * @returns 实例的名称，如果无法获取则返回 undefined
 *
 * @example
 * ```typescript
 * // 普通类
 * getInstanceName(UserService); // 返回 'UserService'
 *
 * // 前向引用
 * getInstanceName(forwardRef(() => UserService)); // 返回 'UserService'
 *
 * // 动态模块
 * getInstanceName({ module: UserModule, providers: [] }); // 返回 'UserModule'
 * ```
 */
const getInstanceName = (instance: unknown): string => {
  if ((instance as ForwardReference)?.forwardRef) {
    return (instance as ForwardReference).forwardRef()?.name;
  }

  if ((instance as DynamicModule)?.module) {
    return (instance as DynamicModule).module?.name;
  }

  return (instance as Type)?.name;
};

/**
 * 获取依赖项的名称
 *
 * 该函数尝试从依赖项中提取可读的名称，按以下优先级：
 * 1. 类名称（通过 getInstanceName）
 * 2. Symbol 的字符串表示
 * 3. 字符串类型的注入令牌（可选是否添加引号）
 * 4. 回退值
 *
 * @param dependency - 依赖项，可以是类、Symbol 或字符串
 * @param fallbackValue - 当依赖项为假值时使用的回退值
 * @param disambiguated - 是否为字符串依赖项添加双引号，默认为 true
 * @returns 依赖项的名称字符串
 *
 * @example
 * ```typescript
 * // 类依赖
 * getDependencyName(UserService, 'unknown'); // 返回 'UserService'
 *
 * // Symbol 依赖
 * getDependencyName(Symbol('USER_REPO'), 'unknown'); // 返回 'Symbol(USER_REPO)'
 *
 * // 字符串依赖
 * getDependencyName('DATABASE_URL', 'unknown'); // 返回 '"DATABASE_URL"'
 * getDependencyName('DATABASE_URL', 'unknown', false); // 返回 'DATABASE_URL'
 *
 * // 空依赖
 * getDependencyName(undefined, 'unknown'); // 返回 'unknown'
 * ```
 */
const getDependencyName = (
  dependency: InjectorDependency | undefined,
  fallbackValue: string,
  disambiguated = true,
): string =>
  // 使用类名称
  getInstanceName(dependency) ||
  // 使用注入令牌（Symbol）
  (isSymbol(dependency) && dependency.toString()) ||
  // 直接使用字符串
  (dependency
    ? disambiguated
      ? `"${dependency as string}"`
      : (dependency as string)
    : undefined) ||
  // 否则使用回退值
  fallbackValue;

/**
 * 获取模块的名称
 *
 * @param module - 模块实例
 * @returns 模块名称，如果无法获取则返回 'current'
 *
 * @example
 * ```typescript
 * getModuleName(appModule); // 返回 'AppModule'
 * getModuleName(undefined); // 返回 'current'
 * ```
 */
const getModuleName = (module: Module | undefined) =>
  (module && getInstanceName(module.metatype)) || 'current';

/**
 * 将作用域数组转换为可读字符串
 *
 * @param scope - 模块作用域数组
 * @returns 格式化的作用域路径，如 'AppModule -> UserModule -> AuthModule'
 *
 * @example
 * ```typescript
 * stringifyScope([AppModule, UserModule, AuthModule]);
 * // 返回 'AppModule -> UserModule -> AuthModule'
 * ```
 */
const stringifyScope = (scope: any[]): string =>
  (scope || []).map(getInstanceName).join(' -> ');

/**
 * 生成未知依赖错误消息
 *
 * 当 NestJS 无法解析某个依赖项时，此函数生成详细的错误消息，
 * 包括问题描述和潜在的解决方案。
 *
 * @param type - 无法实例化的类型名称
 * @param unknownDependencyContext - 依赖上下文信息，包含索引、名称、依赖列表等
 * @param moduleRef - 发生错误的模块引用
 * @returns 格式化的错误消息字符串
 *
 * @example 常见场景
 * ```typescript
 * // 场景1: 忘记在 providers 中注册服务
 * @Module({
 *   providers: [UserController], // 缺少 UserService
 * })
 * class UserModule {}
 *
 * // 错误消息:
 * // Nest can't resolve dependencies of the UserController (?).
 * // Please make sure that the argument UserService at index [0]
 * // is available in the UserModule module.
 *
 * // 场景2: 使用 import type 导致运行时依赖丢失
 * import type { SomeService } from './some.service'; // 错误!
 * // 应该使用: import { SomeService } from './some.service';
 * ```
 */
export const UNKNOWN_DEPENDENCIES_MESSAGE = (
  type: string | symbol,
  unknownDependencyContext: InjectorDependencyContext,
  moduleRef: Module | undefined,
) => {
  const { index, name, dependencies, key } = unknownDependencyContext;
  const moduleName = getModuleName(moduleRef);
  const dependencyName = getDependencyName(name, 'dependency');

  // 检测是否是 import type 导致的问题
  const isImportTypeIssue =
    !isNil(index) &&
    dependencies &&
    (dependencies[index] === undefined ||
      dependencies[index] === Object ||
      (typeof dependencies[index] === 'function' &&
        (dependencies[index] as any).name === 'Object'));

  let potentialSolutions: string;

  if (isImportTypeIssue) {
    potentialSolutions = `\n
Potential solutions:
- The dependency at index [${index}] appears to be undefined at runtime
- This commonly occurs when using 'import type' instead of 'import' for injectable classes
- Check your imports and change:
  ❌ import type { SomeService } from './some.service';
  ✅ import { SomeService } from './some.service';
- Ensure the imported class is decorated with @Injectable() or is a valid provider
- If using dynamic imports, ensure the class is available at runtime, not just for type checking

For more common dependency resolution issues, see: https://docs.nestjs.com/faq/common-errors`;
  } else {
    potentialSolutions =
      // 如果模块名称已明确定义
      moduleName !== 'current'
        ? `\n
Potential solutions:
- Is ${moduleName} a valid NestJS module?
- If ${dependencyName} is a provider, is it part of the current ${moduleName}?
- If ${dependencyName} is exported from a separate @Module, is that module imported within ${moduleName}?
  @Module({
    imports: [ /* the Module containing ${dependencyName} */ ]
  })

For more common dependency resolution issues, see: https://docs.nestjs.com/faq/common-errors`
        : `\n
Potential solutions:
- If ${dependencyName} is a provider, is it part of the current Module?
- If ${dependencyName} is exported from a separate @Module, is that module imported within Module?
  @Module({
    imports: [ /* the Module containing ${dependencyName} */ ]
  })

For more common dependency resolution issues, see: https://docs.nestjs.com/faq/common-errors`;
  }

  let message = `Nest can't resolve dependencies of the ${type.toString()}`;

  if (isNil(index)) {
    message += `. Please make sure that the "${key!.toString()}" property is available in the current context.${potentialSolutions}`;
    return message;
  }
  const dependenciesName = (dependencies || []).map(dependencyName =>
    getDependencyName(dependencyName, '+', false),
  );
  dependenciesName[index] = '?';

  const tokenFragment =
    !isImportTypeIssue && name !== undefined ? ` ${dependencyName}` : '';
  const contextLabel = isImportTypeIssue ? 'current' : moduleName;

  message += ` (`;
  message += dependenciesName.join(', ');
  message += `). Please make sure that the argument${tokenFragment} at index [${index}]`;
  message += ` is available in the ${contextLabel} module.`;
  message += potentialSolutions;

  return message;
};

/**
 * 生成无效中间件错误消息
 *
 * 当中间件类没有实现 use() 方法时抛出此错误。
 *
 * @param text - 模板字符串数组（用于标签模板语法）
 * @param name - 中间件的名称
 * @returns 错误消息字符串
 *
 * @example
 * ```typescript
 * // 正确的中间件实现
 * @Injectable()
 * class LoggerMiddleware implements NestMiddleware {
 *   use(req: Request, res: Response, next: NextFunction) {
 *     console.log('Request...');
 *     next();
 *   }
 * }
 *
 * // 错误的中间件实现 - 缺少 use 方法
 * @Injectable()
 * class BrokenMiddleware {} // 抛出此错误
 * ```
 */
export const INVALID_MIDDLEWARE_MESSAGE = (
  text: TemplateStringsArray,
  name: string,
) => `The middleware doesn't provide the 'use' method (${name})`;

/**
 * 生成未定义前向引用错误消息
 *
 * 当模块之间存在循环依赖，但未正确使用 forwardRef() 时抛出此错误。
 *
 * @param scope - 模块作用域链
 * @returns 错误消息字符串
 *
 * @example
 * ```typescript
 * // 错误: 循环依赖未使用 forwardRef
 * @Module({
 *   imports: [ModuleB], // ModuleB 也导入了 ModuleA
 * })
 * class ModuleA {}
 *
 * // 正确: 使用 forwardRef 解决循环依赖
 * @Module({
 *   imports: [forwardRef(() => ModuleB)],
 * })
 * class ModuleA {}
 * ```
 */
export const UNDEFINED_FORWARDREF_MESSAGE = (
  scope: Type<any>[],
) => `Nest cannot create the module instance. Often, this is because of a circular dependency between modules. Use forwardRef() to avoid it.

(Read more: https://docs.nestjs.com/fundamentals/circular-dependency)
Scope [${stringifyScope(scope)}]
`;

/**
 * 生成无效模块错误消息
 *
 * 当模块的 imports 数组中包含无效值时抛出此错误。
 *
 * @param parentModule - 父模块
 * @param index - 无效导入项在数组中的索引
 * @param scope - 模块作用域链
 * @returns 错误消息字符串
 *
 * @example
 * ```typescript
 * // 错误: imports 数组中包含非模块值
 * @Module({
 *   imports: [
 *     UserModule,
 *     'invalid-string', // 索引 [1] 处的无效值
 *     AuthModule,
 *   ],
 * })
 * class AppModule {}
 * ```
 */
export const INVALID_MODULE_MESSAGE = (
  parentModule: any,
  index: number,
  scope: any[],
) => {
  const parentModuleName = parentModule?.name || 'module';

  return `Nest cannot create the ${parentModuleName} instance.
Received an unexpected value at index [${index}] of the ${parentModuleName} "imports" array.

Scope [${stringifyScope(scope)}]`;
};

/**
 * 生成将非模块类用作模块的错误消息
 *
 * 当在模块的 imports 数组中使用了被 @Injectable()、@Catch() 或 @Controller()
 * 装饰的类时抛出此错误。这些装饰器用于提供者和控制器，不能作为模块导入。
 *
 * @param metatypeUsedAsAModule - 被错误使用的类
 * @param scope - 模块作用域链
 * @returns 错误消息字符串
 *
 * @example
 * ```typescript
 * @Injectable()
 * class UserService {}
 *
 * // 错误: 将服务类放入 imports 数组
 * @Module({
 *   imports: [UserService], // 应该放在 providers 数组中
 * })
 * class AppModule {}
 *
 * // 正确用法
 * @Module({
 *   providers: [UserService],
 * })
 * class AppModule {}
 * ```
 */
export const USING_INVALID_CLASS_AS_A_MODULE_MESSAGE = (
  metatypeUsedAsAModule: Type | ForwardReference,
  scope: any[],
) => {
  const metatypeNameQuote = `"${getInstanceName(metatypeUsedAsAModule)}"`;

  return `Classes annotated with @Injectable(), @Catch(), and @Controller() decorators must not appear in the "imports" array of a module.
Please remove ${metatypeNameQuote} (including forwarded occurrences, if any) from all of the "imports" arrays.

Scope [${stringifyScope(scope)}]
`;
};

/**
 * 生成未定义模块错误消息
 *
 * 当模块的 imports 数组中某个位置的值为 undefined 时抛出此错误。
 * 这通常是由循环依赖或导入语句错误导致的。
 *
 * @param parentModule - 父模块
 * @param index - undefined 值在数组中的索引
 * @param scope - 模块作用域链
 * @returns 错误消息字符串
 *
 * @example
 * ```typescript
 * // 常见原因1: 循环依赖
 * // a.module.ts
 * import { BModule } from './b.module'; // BModule 还未定义
 * @Module({ imports: [BModule] })
 * class AModule {}
 *
 * // 解决方案: 使用 forwardRef
 * @Module({ imports: [forwardRef(() => BModule)] })
 * class AModule {}
 *
 * // 常见原因2: 拼写错误的导入
 * import { UserMdoule } from './user.module'; // 拼写错误
 * ```
 */
export const UNDEFINED_MODULE_MESSAGE = (
  parentModule: any,
  index: number,
  scope: any[],
) => {
  const parentModuleName = parentModule?.name || 'module';

  return `Nest cannot create the ${parentModuleName} instance.
The module at index [${index}] of the ${parentModuleName} "imports" array is undefined.

Potential causes:
- A circular dependency between modules. Use forwardRef() to avoid it. Read more: https://docs.nestjs.com/fundamentals/circular-dependency
- The module at index [${index}] is of type "undefined". Check your import statements and the type of the module.

Scope [${stringifyScope(scope)}]`;
};

/**
 * 生成未知导出错误消息
 *
 * 当模块尝试导出一个不属于其 providers 或 imports 的提供者/模块时抛出此错误。
 *
 * @param token - 尝试导出的令牌（字符串或 Symbol）
 * @param module - 模块名称
 * @returns 错误消息字符串
 *
 * @example
 * ```typescript
 * @Injectable()
 * class UserService {}
 *
 * // 错误: 导出一个未在当前模块中提供的服务
 * @Module({
 *   providers: [], // UserService 未在此处注册
 *   exports: [UserService], // 无法导出
 * })
 * class UserModule {}
 *
 * // 正确用法
 * @Module({
 *   providers: [UserService],
 *   exports: [UserService], // 先提供，再导出
 * })
 * class UserModule {}
 * ```
 */
export const UNKNOWN_EXPORT_MESSAGE = (
  token: string | symbol = 'item',
  module: string,
) => {
  token = isSymbol(token) ? token.toString() : token;

  return `Nest cannot export a provider/module that is not a part of the currently processed module (${module}). Please verify whether the exported ${token} is available in this particular context.

Possible Solutions:
- Is ${token} part of the relevant providers/imports within ${module}?

For more common dependency resolution issues, see: https://docs.nestjs.com/faq/common-errors
`;
};

/**
 * 生成无效类错误消息
 *
 * 当尝试使用 ModuleRef.create() 实例化一个不可构造的值时抛出此错误。
 *
 * @param text - 模板字符串数组
 * @param value - 无效的值
 * @returns 错误消息字符串
 *
 * @example
 * ```typescript
 * // 错误: 尝试实例化非类值
 * const moduleRef = app.get(ModuleRef);
 * moduleRef.create('not-a-class'); // 抛出此错误
 *
 * // 正确用法
 * @Injectable()
 * class MyService {}
 * moduleRef.create(MyService); // 正常工作
 * ```
 */
export const INVALID_CLASS_MESSAGE = (text: TemplateStringsArray, value: any) =>
  `ModuleRef cannot instantiate class (${value} is not constructable).`;

/**
 * 生成无效类作用域错误消息
 *
 * 当尝试使用 get() 方法获取一个作用域为 REQUEST 或 TRANSIENT 的提供者时抛出此错误。
 * 这些作用域的提供者必须使用 resolve() 方法获取。
 *
 * @param text - 模板字符串数组
 * @param name - 提供者名称
 * @returns 错误消息字符串
 *
 * @example
 * ```typescript
 * @Injectable({ scope: Scope.REQUEST })
 * class RequestScopedService {}
 *
 * // 错误: 使用 get() 获取请求作用域的服务
 * const service = moduleRef.get(RequestScopedService); // 抛出此错误
 *
 * // 正确用法: 使用 resolve()
 * const service = await moduleRef.resolve(RequestScopedService);
 * ```
 */
export const INVALID_CLASS_SCOPE_MESSAGE = (
  text: TemplateStringsArray,
  name: string | undefined,
) =>
  `${
    name || 'This class'
  } is marked as a scoped provider. Request and transient-scoped providers can't be used in combination with "get()" method. Please, use "resolve()" instead.`;

/**
 * 生成未知请求映射错误消息
 *
 * 当在模块的 controllers 数组中发现一个没有 @Controller() 装饰器的类时抛出此错误。
 *
 * @param metatype - 无效的控制器类
 * @returns 错误消息字符串
 *
 * @example
 * ```typescript
 * // 错误: 类缺少 @Controller() 装饰器
 * class UserController {
 *   @Get()
 *   findAll() {}
 * }
 *
 * @Module({
 *   controllers: [UserController], // 抛出此错误
 * })
 * class AppModule {}
 *
 * // 正确用法
 * @Controller('users')
 * class UserController {
 *   @Get()
 *   findAll() {}
 * }
 * ```
 */
export const UNKNOWN_REQUEST_MAPPING = (metatype: Type) => {
  const className = metatype.name;
  return className
    ? `An invalid controller has been detected. "${className}" does not have the @Controller() decorator but it is being listed in the "controllers" array of some module.`
    : `An invalid controller has been detected. Perhaps, one of your controllers is missing the @Controller() decorator.`;
};

/**
 * 无效中间件配置错误消息
 *
 * 当在模块的 configure() 方法中传入无效的中间件配置时使用。
 *
 * @example
 * ```typescript
 * // 正确的中间件配置
 * export class AppModule implements NestModule {
 *   configure(consumer: MiddlewareConsumer) {
 *     consumer
 *       .apply(LoggerMiddleware)
 *       .forRoutes('*');
 *   }
 * }
 * ```
 */
export const INVALID_MIDDLEWARE_CONFIGURATION = `An invalid middleware configuration has been passed inside the module 'configure()' method.`;

/**
 * 未处理的运行时异常消息
 *
 * 当发生未被捕获的运行时异常时使用。
 */
export const UNHANDLED_RUNTIME_EXCEPTION = `Unhandled Runtime Exception.`;

/**
 * 无效异常过滤器错误消息
 *
 * 当 @UseFilters() 装饰器接收到无效的异常过滤器时使用。
 *
 * @example
 * ```typescript
 * // 正确的异常过滤器
 * @Catch(HttpException)
 * class HttpExceptionFilter implements ExceptionFilter {
 *   catch(exception: HttpException, host: ArgumentsHost) {
 *     // 处理异常
 *   }
 * }
 *
 * @UseFilters(HttpExceptionFilter)
 * @Controller()
 * class AppController {}
 * ```
 */
export const INVALID_EXCEPTION_FILTER = `Invalid exception filters (@UseFilters()).`;

/**
 * 微服务包未找到异常消息
 *
 * 当尝试使用微服务功能但未安装 @nestjs/microservices 包时使用。
 *
 * @example
 * ```typescript
 * // 解决方案: 安装微服务包
 * // npm install @nestjs/microservices
 * // 或
 * // yarn add @nestjs/microservices
 * ```
 */
export const MICROSERVICES_PACKAGE_NOT_FOUND_EXCEPTION = `Unable to load @nestjs/microservices package. (Please make sure that it's already installed.)`;
