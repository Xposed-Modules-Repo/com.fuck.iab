// description: Sets up the Frida Java/IL2CPP bridge and provides shared helpers for finding classes, methods, and app context. Disabling this stops all bundled scripts from running.
// summary: shared helpers and environment setup
(() => {
  // node_modules/frida-il2cpp-bridge/dist/index.js
  var __decorate = function(decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
  };
  var Il2Cpp;
  (function(Il2Cpp2) {
    Il2Cpp2.application = {
      /**
       * Gets the data path name of the current application, e.g.
       * `/data/emulated/0/Android/data/com.example.application/files`
       * on Android.
       *
       * **This information is not guaranteed to exist.**
       *
       * ```ts
       * Il2Cpp.perform(() => {
       *     // prints /data/emulated/0/Android/data/com.example.application/files
       *     console.log(Il2Cpp.application.dataPath);
       * });
       * ```
       */
      get dataPath() {
        return unityEngineCall("get_persistentDataPath");
      },
      /**
       * Gets the identifier name of the current application, e.g.
       * `com.example.application` on Android.
       *
       * In case the identifier cannot be retrieved, the main module name is
       * returned instead, which typically is the process name.
       *
       * ```ts
       * Il2Cpp.perform(() => {
       *     // prints com.example.application
       *     console.log(Il2Cpp.application.identifier);
       * });
       * ```
       */
      get identifier() {
        return unityEngineCall("get_identifier") ?? unityEngineCall("get_bundleIdentifier") ?? Process.mainModule.name;
      },
      /**
       * Gets the version name of the current application, e.g. `4.12.8`.
       *
       * In case the version cannot be retrieved, an hash of the IL2CPP
       * module is returned instead.
       *
       * ```ts
       * Il2Cpp.perform(() => {
       *     // prints 4.12.8
       *     console.log(Il2Cpp.application.version);
       * });
       * ```
       */
      get version() {
        return unityEngineCall("get_version") ?? Il2Cpp2.module.enumerateSections().reduce((checksum, section) => {
          return [".text", "__text"].includes(section.name) ? checksum.update(ArrayBuffer.wrap(section.address, section.size)) : checksum;
        }, new Checksum("md5")).getString();
      }
    };
    getter(Il2Cpp2, "unityVersion", () => {
      try {
        const unityVersion = Il2Cpp2.$config.unityVersion ?? unityEngineCall("get_unityVersion");
        if (unityVersion != null) {
          return unityVersion;
        }
      } catch (_) {
      }
      const rangeProvider = function* () {
        yield* Il2Cpp2.module.enumerateSections().filter((_) => _.name == ".rodata" || _.name == ".rdata" || _.name == "__TEXT").map((_) => ({ base: _.address, size: _.size }));
        yield* Il2Cpp2.module.enumerateRanges("r--");
        yield* Process.enumerateRanges("r--").filter((_) => _.file != void 0 && _.file.path != Il2Cpp2.module.path);
      };
      for (const range of rangeProvider()) {
        let matches;
        try {
          matches = Memory.scanSync(range.base, range.size, "69 6c 32 63 70 70");
        } catch (_) {
          continue;
        }
        for (let { address } of matches) {
          while (address.readU8() != 0) {
            address = address.sub(1);
          }
          const match = UnityVersion.find(address.add(1).readCString());
          if (match != void 0) {
            return match;
          }
        }
      }
      raise("couldn't determine the Unity version, please specify it manually");
    }, lazy);
    function unityEngineCall(method) {
      const icallHandle = Il2Cpp2.exports.resolveInternalCall(Memory.allocUtf8String("UnityEngine.Application::" + method));
      return (icallHandle.isNull() ? Il2Cpp2.domain.tryAssembly("UnityEngine.CoreModule")?.image?.tryClass("UnityEngine.Application")?.tryMethod(method)?.invoke() : new Il2Cpp2.String(new NativeFunction(icallHandle, "pointer", [])()))?.asNullable()?.content ?? null;
    }
  })(Il2Cpp || (Il2Cpp = {}));
  var Il2Cpp;
  (function(Il2Cpp2) {
    function boxed(value, type) {
      const mapping = {
        int8: "System.SByte",
        uint8: "System.Byte",
        int16: "System.Int16",
        uint16: "System.UInt16",
        int32: "System.Int32",
        uint32: "System.UInt32",
        int64: "System.Int64",
        uint64: "System.UInt64",
        char: "System.Char",
        intptr: "System.IntPtr",
        uintptr: "System.UIntPtr"
      };
      const className = typeof value == "boolean" ? "System.Boolean" : typeof value == "number" ? mapping[type ?? "int32"] : value instanceof Int64 ? "System.Int64" : value instanceof UInt64 ? "System.UInt64" : value instanceof NativePointer ? mapping[type ?? "intptr"] : raise(`Cannot create boxed primitive using value of type '${typeof value}'`);
      const object = Il2Cpp2.corlib.class(className ?? raise(`Unknown primitive type name '${type}'`)).alloc();
      (object.tryField("m_value") ?? object.tryField("_pointer") ?? raise(`Could not find primitive field in class '${className}'`)).value = value;
      return object;
    }
    Il2Cpp2.boxed = boxed;
  })(Il2Cpp || (Il2Cpp = {}));
  var Il2Cpp;
  (function(Il2Cpp2) {
    Il2Cpp2.$config = {
      moduleName: void 0,
      unityVersion: void 0,
      exports: void 0
    };
  })(Il2Cpp || (Il2Cpp = {}));
  var Il2Cpp;
  (function(Il2Cpp2) {
    function installExceptionListener(targetThread = "current") {
      const currentThread = Il2Cpp2.exports.threadGetCurrent();
      return Interceptor.attach(Il2Cpp2.module.getExportByName("__cxa_throw"), function(args) {
        if (targetThread == "current" && !Il2Cpp2.exports.threadGetCurrent().equals(currentThread)) {
          return;
        }
        inform(new Il2Cpp2.Object(args[0].readPointer()));
      });
    }
    Il2Cpp2.installExceptionListener = installExceptionListener;
  })(Il2Cpp || (Il2Cpp = {}));
  var Il2Cpp;
  (function(Il2Cpp2) {
    Il2Cpp2.exports = {
      get alloc() {
        return r("il2cpp_alloc", "pointer", ["size_t"]);
      },
      get arrayGetLength() {
        return r("il2cpp_array_length", "uint32", ["pointer"]);
      },
      get arrayNew() {
        return r("il2cpp_array_new", "pointer", ["pointer", "uint32"]);
      },
      get assemblyGetImage() {
        return r("il2cpp_assembly_get_image", "pointer", ["pointer"]);
      },
      get classForEach() {
        return r("il2cpp_class_for_each", "void", ["pointer", "pointer"]);
      },
      get classFromName() {
        return r("il2cpp_class_from_name", "pointer", ["pointer", "pointer", "pointer"]);
      },
      get classFromObject() {
        return r("il2cpp_class_from_system_type", "pointer", ["pointer"]);
      },
      get classGetArrayClass() {
        return r("il2cpp_array_class_get", "pointer", ["pointer", "uint32"]);
      },
      get classGetArrayElementSize() {
        return r("il2cpp_class_array_element_size", "int", ["pointer"]);
      },
      get classGetAssemblyName() {
        return r("il2cpp_class_get_assemblyname", "pointer", ["pointer"]);
      },
      get classGetBaseType() {
        return r("il2cpp_class_enum_basetype", "pointer", ["pointer"]);
      },
      get classGetDeclaringType() {
        return r("il2cpp_class_get_declaring_type", "pointer", ["pointer"]);
      },
      get classGetElementClass() {
        return r("il2cpp_class_get_element_class", "pointer", ["pointer"]);
      },
      get classGetFieldFromName() {
        return r("il2cpp_class_get_field_from_name", "pointer", ["pointer", "pointer"]);
      },
      get classGetFields() {
        return r("il2cpp_class_get_fields", "pointer", ["pointer", "pointer"]);
      },
      get classGetFlags() {
        return r("il2cpp_class_get_flags", "int", ["pointer"]);
      },
      get classGetImage() {
        return r("il2cpp_class_get_image", "pointer", ["pointer"]);
      },
      get classGetInstanceSize() {
        return r("il2cpp_class_instance_size", "int32", ["pointer"]);
      },
      get classGetInterfaces() {
        return r("il2cpp_class_get_interfaces", "pointer", ["pointer", "pointer"]);
      },
      get classGetMethodFromName() {
        return r("il2cpp_class_get_method_from_name", "pointer", ["pointer", "pointer", "int"]);
      },
      get classGetMethods() {
        return r("il2cpp_class_get_methods", "pointer", ["pointer", "pointer"]);
      },
      get classGetName() {
        return r("il2cpp_class_get_name", "pointer", ["pointer"]);
      },
      get classGetNamespace() {
        return r("il2cpp_class_get_namespace", "pointer", ["pointer"]);
      },
      get classGetNestedClasses() {
        return r("il2cpp_class_get_nested_types", "pointer", ["pointer", "pointer"]);
      },
      get classGetParent() {
        return r("il2cpp_class_get_parent", "pointer", ["pointer"]);
      },
      get classGetStaticFieldData() {
        return r("il2cpp_class_get_static_field_data", "pointer", ["pointer"]);
      },
      get classGetValueTypeSize() {
        return r("il2cpp_class_value_size", "int32", ["pointer", "pointer"]);
      },
      get classGetType() {
        return r("il2cpp_class_get_type", "pointer", ["pointer"]);
      },
      get classHasReferences() {
        return r("il2cpp_class_has_references", "bool", ["pointer"]);
      },
      get classInitialize() {
        return r("il2cpp_runtime_class_init", "void", ["pointer"]);
      },
      get classIsAbstract() {
        return r("il2cpp_class_is_abstract", "bool", ["pointer"]);
      },
      get classIsAssignableFrom() {
        return r("il2cpp_class_is_assignable_from", "bool", ["pointer", "pointer"]);
      },
      get classIsBlittable() {
        return r("il2cpp_class_is_blittable", "bool", ["pointer"]);
      },
      get classIsEnum() {
        return r("il2cpp_class_is_enum", "bool", ["pointer"]);
      },
      get classIsGeneric() {
        return r("il2cpp_class_is_generic", "bool", ["pointer"]);
      },
      get classIsInflated() {
        return r("il2cpp_class_is_inflated", "bool", ["pointer"]);
      },
      get classIsInterface() {
        return r("il2cpp_class_is_interface", "bool", ["pointer"]);
      },
      get classIsSubclassOf() {
        return r("il2cpp_class_is_subclass_of", "bool", ["pointer", "pointer", "bool"]);
      },
      get classIsValueType() {
        return r("il2cpp_class_is_valuetype", "bool", ["pointer"]);
      },
      get domainGetAssemblyFromName() {
        return r("il2cpp_domain_assembly_open", "pointer", ["pointer", "pointer"]);
      },
      get domainGet() {
        return r("il2cpp_domain_get", "pointer", []);
      },
      get domainGetAssemblies() {
        return r("il2cpp_domain_get_assemblies", "pointer", ["pointer", "pointer"]);
      },
      get fieldGetClass() {
        return r("il2cpp_field_get_parent", "pointer", ["pointer"]);
      },
      get fieldGetFlags() {
        return r("il2cpp_field_get_flags", "int", ["pointer"]);
      },
      get fieldGetName() {
        return r("il2cpp_field_get_name", "pointer", ["pointer"]);
      },
      get fieldGetOffset() {
        return r("il2cpp_field_get_offset", "int32", ["pointer"]);
      },
      get fieldGetStaticValue() {
        return r("il2cpp_field_static_get_value", "void", ["pointer", "pointer"]);
      },
      get fieldGetType() {
        return r("il2cpp_field_get_type", "pointer", ["pointer"]);
      },
      get fieldSetStaticValue() {
        return r("il2cpp_field_static_set_value", "void", ["pointer", "pointer"]);
      },
      get free() {
        return r("il2cpp_free", "void", ["pointer"]);
      },
      get gcCollect() {
        return r("il2cpp_gc_collect", "void", ["int"]);
      },
      get gcCollectALittle() {
        return r("il2cpp_gc_collect_a_little", "void", []);
      },
      get gcDisable() {
        return r("il2cpp_gc_disable", "void", []);
      },
      get gcEnable() {
        return r("il2cpp_gc_enable", "void", []);
      },
      get gcForEachHeap() {
        return r("il2cpp_gc_foreach_heap", "void", ["pointer", "pointer"]);
      },
      get gcGetHeapSize() {
        return r("il2cpp_gc_get_heap_size", "int64", []);
      },
      get gcGetMaxTimeSlice() {
        return r("il2cpp_gc_get_max_time_slice_ns", "int64", []);
      },
      get gcGetUsedSize() {
        return r("il2cpp_gc_get_used_size", "int64", []);
      },
      get gcHandleGetTarget() {
        return r("il2cpp_gchandle_get_target", "pointer", ["uint32"]);
      },
      get gcHandleFree() {
        return r("il2cpp_gchandle_free", "void", ["uint32"]);
      },
      get gcHandleNew() {
        return r("il2cpp_gchandle_new", "uint32", ["pointer", "bool"]);
      },
      get gcHandleNewWeakRef() {
        return r("il2cpp_gchandle_new_weakref", "uint32", ["pointer", "bool"]);
      },
      get gcIsDisabled() {
        return r("il2cpp_gc_is_disabled", "bool", []);
      },
      get gcIsIncremental() {
        return r("il2cpp_gc_is_incremental", "bool", []);
      },
      get gcSetMaxTimeSlice() {
        return r("il2cpp_gc_set_max_time_slice_ns", "void", ["int64"]);
      },
      get gcStartIncrementalCollection() {
        return r("il2cpp_gc_start_incremental_collection", "void", []);
      },
      get gcStartWorld() {
        return r("il2cpp_start_gc_world", "void", []);
      },
      get gcStopWorld() {
        return r("il2cpp_stop_gc_world", "void", []);
      },
      get getCorlib() {
        return r("il2cpp_get_corlib", "pointer", []);
      },
      get imageGetAssembly() {
        return r("il2cpp_image_get_assembly", "pointer", ["pointer"]);
      },
      get imageGetClass() {
        return r("il2cpp_image_get_class", "pointer", ["pointer", "uint"]);
      },
      get imageGetClassCount() {
        return r("il2cpp_image_get_class_count", "uint32", ["pointer"]);
      },
      get imageGetName() {
        return r("il2cpp_image_get_name", "pointer", ["pointer"]);
      },
      get initialize() {
        return r("il2cpp_init", "void", ["pointer"]);
      },
      get livenessAllocateStruct() {
        return r("il2cpp_unity_liveness_allocate_struct", "pointer", ["pointer", "int", "pointer", "pointer", "pointer"]);
      },
      get livenessCalculationBegin() {
        return r("il2cpp_unity_liveness_calculation_begin", "pointer", ["pointer", "int", "pointer", "pointer", "pointer", "pointer"]);
      },
      get livenessCalculationEnd() {
        return r("il2cpp_unity_liveness_calculation_end", "void", ["pointer"]);
      },
      get livenessCalculationFromStatics() {
        return r("il2cpp_unity_liveness_calculation_from_statics", "void", ["pointer"]);
      },
      get livenessFinalize() {
        return r("il2cpp_unity_liveness_finalize", "void", ["pointer"]);
      },
      get livenessFreeStruct() {
        return r("il2cpp_unity_liveness_free_struct", "void", ["pointer"]);
      },
      get memorySnapshotCapture() {
        return r("il2cpp_capture_memory_snapshot", "pointer", []);
      },
      get memorySnapshotFree() {
        return r("il2cpp_free_captured_memory_snapshot", "void", ["pointer"]);
      },
      get memorySnapshotGetClasses() {
        return r("il2cpp_memory_snapshot_get_classes", "pointer", ["pointer", "pointer"]);
      },
      get memorySnapshotGetObjects() {
        return r("il2cpp_memory_snapshot_get_objects", "pointer", ["pointer", "pointer"]);
      },
      get methodGetClass() {
        return r("il2cpp_method_get_class", "pointer", ["pointer"]);
      },
      get methodGetFlags() {
        return r("il2cpp_method_get_flags", "uint32", ["pointer", "pointer"]);
      },
      get methodGetName() {
        return r("il2cpp_method_get_name", "pointer", ["pointer"]);
      },
      get methodGetObject() {
        return r("il2cpp_method_get_object", "pointer", ["pointer", "pointer"]);
      },
      get methodGetParameterCount() {
        return r("il2cpp_method_get_param_count", "uint8", ["pointer"]);
      },
      get methodGetParameterName() {
        return r("il2cpp_method_get_param_name", "pointer", ["pointer", "uint32"]);
      },
      get methodGetParameters() {
        return r("il2cpp_method_get_parameters", "pointer", ["pointer", "pointer"]);
      },
      get methodGetParameterType() {
        return r("il2cpp_method_get_param", "pointer", ["pointer", "uint32"]);
      },
      get methodGetReturnType() {
        return r("il2cpp_method_get_return_type", "pointer", ["pointer"]);
      },
      get methodIsGeneric() {
        return r("il2cpp_method_is_generic", "bool", ["pointer"]);
      },
      get methodIsInflated() {
        return r("il2cpp_method_is_inflated", "bool", ["pointer"]);
      },
      get methodIsInstance() {
        return r("il2cpp_method_is_instance", "bool", ["pointer"]);
      },
      get monitorEnter() {
        return r("il2cpp_monitor_enter", "void", ["pointer"]);
      },
      get monitorExit() {
        return r("il2cpp_monitor_exit", "void", ["pointer"]);
      },
      get monitorPulse() {
        return r("il2cpp_monitor_pulse", "void", ["pointer"]);
      },
      get monitorPulseAll() {
        return r("il2cpp_monitor_pulse_all", "void", ["pointer"]);
      },
      get monitorTryEnter() {
        return r("il2cpp_monitor_try_enter", "bool", ["pointer", "uint32"]);
      },
      get monitorTryWait() {
        return r("il2cpp_monitor_try_wait", "bool", ["pointer", "uint32"]);
      },
      get monitorWait() {
        return r("il2cpp_monitor_wait", "void", ["pointer"]);
      },
      get objectGetClass() {
        return r("il2cpp_object_get_class", "pointer", ["pointer"]);
      },
      get objectGetVirtualMethod() {
        return r("il2cpp_object_get_virtual_method", "pointer", ["pointer", "pointer"]);
      },
      get objectInitialize() {
        return r("il2cpp_runtime_object_init_exception", "void", ["pointer", "pointer"]);
      },
      get objectNew() {
        return r("il2cpp_object_new", "pointer", ["pointer"]);
      },
      get objectGetSize() {
        return r("il2cpp_object_get_size", "uint32", ["pointer"]);
      },
      get objectUnbox() {
        return r("il2cpp_object_unbox", "pointer", ["pointer"]);
      },
      get resolveInternalCall() {
        return r("il2cpp_resolve_icall", "pointer", ["pointer"]);
      },
      get stringGetChars() {
        return r("il2cpp_string_chars", "pointer", ["pointer"]);
      },
      get stringGetLength() {
        return r("il2cpp_string_length", "int32", ["pointer"]);
      },
      get stringNew() {
        return r("il2cpp_string_new", "pointer", ["pointer"]);
      },
      get valueTypeBox() {
        return r("il2cpp_value_box", "pointer", ["pointer", "pointer"]);
      },
      get threadAttach() {
        return r("il2cpp_thread_attach", "pointer", ["pointer"]);
      },
      get threadDetach() {
        return r("il2cpp_thread_detach", "void", ["pointer"]);
      },
      get threadGetAttachedThreads() {
        return r("il2cpp_thread_get_all_attached_threads", "pointer", ["pointer"]);
      },
      get threadGetCurrent() {
        return r("il2cpp_thread_current", "pointer", []);
      },
      get threadIsVm() {
        return r("il2cpp_is_vm_thread", "bool", ["pointer"]);
      },
      get typeEquals() {
        return r("il2cpp_type_equals", "bool", ["pointer", "pointer"]);
      },
      get typeGetClass() {
        return r("il2cpp_class_from_type", "pointer", ["pointer"]);
      },
      get typeGetName() {
        return r("il2cpp_type_get_name", "pointer", ["pointer"]);
      },
      get typeGetObject() {
        return r("il2cpp_type_get_object", "pointer", ["pointer"]);
      },
      get typeGetTypeEnum() {
        return r("il2cpp_type_get_type", "int", ["pointer"]);
      }
    };
    decorate(Il2Cpp2.exports, lazy);
    getter(Il2Cpp2, "memorySnapshotExports", () => new CModule("#include <stdint.h>\n#include <string.h>\n\ntypedef struct Il2CppManagedMemorySnapshot Il2CppManagedMemorySnapshot;\ntypedef struct Il2CppMetadataType Il2CppMetadataType;\n\nstruct Il2CppManagedMemorySnapshot\n{\n  struct Il2CppManagedHeap\n  {\n    uint32_t section_count;\n    void * sections;\n  } heap;\n  struct Il2CppStacks\n  {\n    uint32_t stack_count;\n    void * stacks;\n  } stacks;\n  struct Il2CppMetadataSnapshot\n  {\n    uint32_t type_count;\n    Il2CppMetadataType * types;\n  } metadata_snapshot;\n  struct Il2CppGCHandles\n  {\n    uint32_t tracked_object_count;\n    void ** pointers_to_objects;\n  } gc_handles;\n  struct Il2CppRuntimeInformation\n  {\n    uint32_t pointer_size;\n    uint32_t object_header_size;\n    uint32_t array_header_size;\n    uint32_t array_bounds_offset_in_header;\n    uint32_t array_size_offset_in_header;\n    uint32_t allocation_granularity;\n  } runtime_information;\n  void * additional_user_information;\n};\n\nstruct Il2CppMetadataType\n{\n  uint32_t flags;\n  void * fields;\n  uint32_t field_count;\n  uint32_t statics_size;\n  uint8_t * statics;\n  uint32_t base_or_element_type_index;\n  char * name;\n  const char * assembly_name;\n  uint64_t type_info_address;\n  uint32_t size;\n};\n\nuintptr_t\nil2cpp_memory_snapshot_get_classes (\n    const Il2CppManagedMemorySnapshot * snapshot, Il2CppMetadataType ** iter)\n{\n  const int zero = 0;\n  const void * null = 0;\n\n  if (iter != NULL && snapshot->metadata_snapshot.type_count > zero)\n  {\n    if (*iter == null)\n    {\n      *iter = snapshot->metadata_snapshot.types;\n      return (uintptr_t) (*iter)->type_info_address;\n    }\n    else\n    {\n      Il2CppMetadataType * metadata_type = *iter + 1;\n\n      if (metadata_type < snapshot->metadata_snapshot.types +\n                              snapshot->metadata_snapshot.type_count)\n      {\n        *iter = metadata_type;\n        return (uintptr_t) (*iter)->type_info_address;\n      }\n    }\n  }\n  return 0;\n}\n\nvoid **\nil2cpp_memory_snapshot_get_objects (\n    const Il2CppManagedMemorySnapshot * snapshot, uint32_t * size)\n{\n  *size = snapshot->gc_handles.tracked_object_count;\n  return snapshot->gc_handles.pointers_to_objects;\n}\n"), lazy);
    function r(exportName, retType, argTypes) {
      const handle = Il2Cpp2.$config.exports?.[exportName]?.() ?? Il2Cpp2.module.findExportByName(exportName) ?? Il2Cpp2.memorySnapshotExports[exportName];
      const target = new NativeFunction(handle ?? NULL, retType, argTypes);
      return target.isNull() ? new Proxy(target, {
        get(value, name) {
          const property = value[name];
          return typeof property === "function" ? property.bind(value) : property;
        },
        apply() {
          if (handle == null) {
            raise(`couldn't resolve export ${exportName}`);
          } else if (handle.isNull()) {
            raise(`export ${exportName} points to NULL IL2CPP library has likely been stripped, obfuscated, or customized`);
          }
        }
      }) : target;
    }
  })(Il2Cpp || (Il2Cpp = {}));
  var Il2Cpp;
  (function(Il2Cpp2) {
    function is2(klass) {
      return (element) => {
        if (element instanceof Il2Cpp2.Class) {
          return klass.isAssignableFrom(element);
        } else {
          return klass.isAssignableFrom(element.class);
        }
      };
    }
    Il2Cpp2.is = is2;
    function isExactly(klass) {
      return (element) => {
        if (element instanceof Il2Cpp2.Class) {
          return element.equals(klass);
        } else {
          return element.class.equals(klass);
        }
      };
    }
    Il2Cpp2.isExactly = isExactly;
  })(Il2Cpp || (Il2Cpp = {}));
  var Il2Cpp;
  (function(Il2Cpp2) {
    Il2Cpp2.gc = {
      /**
       * Gets the allocated heap sections managed by IL2CPP.
       */
      get heapSections() {
        const ranges = [];
        Il2Cpp2.exports.gcForEachHeap(new NativeCallback((data, _) => {
          ranges.push({
            base: data.readPointer(),
            size: data.add(Process.pointerSize).readU32()
          });
        }, "void", ["pointer", "pointer"]), NULL);
        return ranges;
      },
      /**
       * Gets the heap size in bytes.
       */
      get heapSize() {
        return Il2Cpp2.exports.gcGetHeapSize();
      },
      /**
       * Determines whether the garbage collector is enabled.
       */
      get isEnabled() {
        return !Il2Cpp2.exports.gcIsDisabled();
      },
      /**
       * Determines whether the garbage collector is incremental
       * ([source](https://docs.unity3d.com/Manual/performance-incremental-garbage-collection.html)).
       */
      get isIncremental() {
        return !!Il2Cpp2.exports.gcIsIncremental();
      },
      /**
       * Gets the number of nanoseconds the garbage collector can spend in a
       * collection step.
       */
      get maxTimeSlice() {
        return Il2Cpp2.exports.gcGetMaxTimeSlice();
      },
      /**
       * Gets the used heap size in bytes.
       */
      get usedHeapSize() {
        return Il2Cpp2.exports.gcGetUsedSize();
      },
      /**
       * Enables or disables the garbage collector.
       */
      set isEnabled(value) {
        value ? Il2Cpp2.exports.gcEnable() : Il2Cpp2.exports.gcDisable();
      },
      /**
       *  Sets the number of nanoseconds the garbage collector can spend in
       * a collection step.
       */
      set maxTimeSlice(nanoseconds) {
        Il2Cpp2.exports.gcSetMaxTimeSlice(nanoseconds);
      },
      /**
       * Returns the heap allocated objects of the specified class. \
       * This variant reads GC descriptors.
       */
      choose(klass) {
        const matches = [];
        const callback = (objects, size) => {
          for (let i = 0; i < size; i++) {
            matches.push(new Il2Cpp2.Object(objects.add(i * Process.pointerSize).readPointer()));
          }
        };
        const chooseCallback = new NativeCallback(callback, "void", ["pointer", "int", "pointer"]);
        if (!Il2Cpp2.exports.livenessCalculationBegin.isNull()) {
          const onWorld = new NativeCallback(() => {
          }, "void", []);
          const state = Il2Cpp2.exports.livenessCalculationBegin(klass, 0, chooseCallback, NULL, onWorld, onWorld);
          Il2Cpp2.exports.livenessCalculationFromStatics(state);
          Il2Cpp2.exports.livenessCalculationEnd(state);
        } else {
          const realloc = (handle, size) => {
            if (!handle.isNull() && size.compare(0) == 0) {
              Il2Cpp2.free(handle);
              return NULL;
            } else {
              return Il2Cpp2.alloc(size);
            }
          };
          const reallocCallback = new NativeCallback(realloc, "pointer", ["pointer", "size_t", "pointer"]);
          this.stopWorld();
          const state = Il2Cpp2.exports.livenessAllocateStruct(klass, 0, chooseCallback, NULL, reallocCallback);
          Il2Cpp2.exports.livenessCalculationFromStatics(state);
          Il2Cpp2.exports.livenessFinalize(state);
          this.startWorld();
          Il2Cpp2.exports.livenessFreeStruct(state);
        }
        return matches;
      },
      /**
       * Forces a garbage collection of the specified generation.
       */
      collect(generation) {
        Il2Cpp2.exports.gcCollect(generation < 0 ? 0 : generation > 2 ? 2 : generation);
      },
      /**
       * Forces a garbage collection.
       */
      collectALittle() {
        Il2Cpp2.exports.gcCollectALittle();
      },
      /**
       *  Resumes all the previously stopped threads.
       */
      startWorld() {
        return Il2Cpp2.exports.gcStartWorld();
      },
      /**
       * Performs an incremental garbage collection.
       */
      startIncrementalCollection() {
        return Il2Cpp2.exports.gcStartIncrementalCollection();
      },
      /**
       * Stops all threads which may access the garbage collected heap, other
       * than the caller.
       */
      stopWorld() {
        return Il2Cpp2.exports.gcStopWorld();
      }
    };
  })(Il2Cpp || (Il2Cpp = {}));
  var Android;
  (function(Android2) {
    getter(Android2, "apiLevel", () => {
      const value = getProperty("ro.build.version.sdk");
      return value ? parseInt(value) : null;
    }, lazy);
    function getProperty(name) {
      const handle = Process.findModuleByName("libc.so")?.findExportByName("__system_property_get");
      if (handle) {
        const __system_property_get = new NativeFunction(handle, "void", ["pointer", "pointer"]);
        const value = Memory.alloc(92).writePointer(NULL);
        __system_property_get(Memory.allocUtf8String(name), value);
        return value.readCString() ?? void 0;
      }
    }
  })(Android || (Android = {}));
  function raise(message) {
    const error = new Error(message);
    error.name = "Il2CppError";
    error.stack = error.stack?.replace(/^(Il2Cpp)?Error/, "\x1B[0m\x1B[38;5;9mil2cpp\x1B[0m")?.replace(/\n    at (.+) \((.+):(.+)\)/, "\x1B[3m\x1B[2m")?.concat("\x1B[0m");
    throw error;
  }
  function warn(message) {
    globalThis.console.log(`\x1B[38;5;11mil2cpp\x1B[0m: ${message}`);
  }
  function inform(message) {
    globalThis.console.log(`\x1B[38;5;12mil2cpp\x1B[0m: ${message}`);
  }
  function decorate(target, decorator, descriptors = Object.getOwnPropertyDescriptors(target)) {
    for (const key in descriptors) {
      descriptors[key] = decorator(target, key, descriptors[key]);
    }
    Object.defineProperties(target, descriptors);
    return target;
  }
  function getter(target, key, get, decorator) {
    globalThis.Object.defineProperty(target, key, decorator?.(target, key, { get, configurable: true }) ?? { get, configurable: true });
  }
  function lazy(_, propertyKey, descriptor) {
    const getter2 = descriptor.get;
    if (!getter2) {
      throw new Error("@lazy can only be applied to getter accessors");
    }
    descriptor.get = function() {
      const value = getter2.call(this);
      Object.defineProperty(this, propertyKey, {
        value,
        configurable: descriptor.configurable,
        enumerable: descriptor.enumerable,
        writable: false
      });
      return value;
    };
    return descriptor;
  }
  var NativeStruct = class {
    handle;
    constructor(handleOrWrapper) {
      if (handleOrWrapper instanceof NativePointer) {
        this.handle = handleOrWrapper;
      } else {
        this.handle = handleOrWrapper.handle;
      }
    }
    equals(other) {
      return this.handle.equals(other.handle);
    }
    isNull() {
      return this.handle.isNull();
    }
    asNullable() {
      return this.isNull() ? null : this;
    }
  };
  function addFlippedEntries(obj) {
    return Object.keys(obj).reduce((obj2, key) => (obj2[obj2[key]] = key, obj2), obj);
  }
  NativePointer.prototype.offsetOf = function(condition, depth) {
    depth ??= 512;
    for (let i = 0; depth > 0 ? i < depth : i < -depth; i++) {
      if (condition(depth > 0 ? this.add(i) : this.sub(i))) {
        return i;
      }
    }
    return null;
  };
  function readNativeIterator(block) {
    const array = [];
    const iterator = Memory.alloc(Process.pointerSize);
    let handle = block(iterator);
    while (!handle.isNull()) {
      array.push(handle);
      handle = block(iterator);
    }
    return array;
  }
  function readNativeList(block) {
    const lengthPointer = Memory.alloc(Process.pointerSize);
    const startPointer = block(lengthPointer);
    if (startPointer.isNull()) {
      return [];
    }
    const array = new Array(lengthPointer.readInt());
    for (let i = 0; i < array.length; i++) {
      array[i] = startPointer.add(i * Process.pointerSize).readPointer();
    }
    return array;
  }
  function recycle(Class) {
    return new Proxy(Class, {
      cache: /* @__PURE__ */ new Map(),
      construct(Target, argArray) {
        const handle = argArray[0].toUInt32();
        if (!this.cache.has(handle)) {
          this.cache.set(handle, new Target(argArray[0]));
        }
        return this.cache.get(handle);
      }
    });
  }
  var UnityVersion;
  (function(UnityVersion2) {
    const pattern = /(6\d{3}|20\d{2}|\d)\.(\d)\.(\d{1,2})(?:[abcfp]|rc){0,2}\d?/;
    function find(string) {
      return string?.match(pattern)?.[0];
    }
    UnityVersion2.find = find;
    function gte(a, b) {
      return compare(a, b) >= 0;
    }
    UnityVersion2.gte = gte;
    function lt2(a, b) {
      return compare(a, b) < 0;
    }
    UnityVersion2.lt = lt2;
    function compare(a, b) {
      const aMatches = a.match(pattern);
      const bMatches = b.match(pattern);
      for (let i = 1; i <= 3; i++) {
        const a2 = Number(aMatches?.[i] ?? -1);
        const b2 = Number(bMatches?.[i] ?? -1);
        if (a2 > b2)
          return 1;
        else if (a2 < b2)
          return -1;
      }
      return 0;
    }
  })(UnityVersion || (UnityVersion = {}));
  var Il2Cpp;
  (function(Il2Cpp2) {
    function alloc(size = Process.pointerSize) {
      return Il2Cpp2.exports.alloc(size);
    }
    Il2Cpp2.alloc = alloc;
    function free(pointer) {
      return Il2Cpp2.exports.free(pointer);
    }
    Il2Cpp2.free = free;
    function read(pointer, type) {
      switch (type.enumValue) {
        case Il2Cpp2.Type.Enum.BOOLEAN:
          return !!pointer.readS8();
        case Il2Cpp2.Type.Enum.BYTE:
          return pointer.readS8();
        case Il2Cpp2.Type.Enum.UBYTE:
          return pointer.readU8();
        case Il2Cpp2.Type.Enum.SHORT:
          return pointer.readS16();
        case Il2Cpp2.Type.Enum.USHORT:
          return pointer.readU16();
        case Il2Cpp2.Type.Enum.INT:
          return pointer.readS32();
        case Il2Cpp2.Type.Enum.UINT:
          return pointer.readU32();
        case Il2Cpp2.Type.Enum.CHAR:
          return pointer.readU16();
        case Il2Cpp2.Type.Enum.LONG:
          return pointer.readS64();
        case Il2Cpp2.Type.Enum.ULONG:
          return pointer.readU64();
        case Il2Cpp2.Type.Enum.FLOAT:
          return pointer.readFloat();
        case Il2Cpp2.Type.Enum.DOUBLE:
          return pointer.readDouble();
        case Il2Cpp2.Type.Enum.NINT:
        case Il2Cpp2.Type.Enum.NUINT:
          return pointer.readPointer();
        case Il2Cpp2.Type.Enum.POINTER:
          return new Il2Cpp2.Pointer(pointer.readPointer(), type.class.baseType);
        case Il2Cpp2.Type.Enum.VALUE_TYPE:
          return new Il2Cpp2.ValueType(pointer, type);
        case Il2Cpp2.Type.Enum.OBJECT:
        case Il2Cpp2.Type.Enum.CLASS:
          return new Il2Cpp2.Object(pointer.readPointer());
        case Il2Cpp2.Type.Enum.GENERIC_INSTANCE:
          return type.class.isValueType ? new Il2Cpp2.ValueType(pointer, type) : new Il2Cpp2.Object(pointer.readPointer());
        case Il2Cpp2.Type.Enum.STRING:
          return new Il2Cpp2.String(pointer.readPointer());
        case Il2Cpp2.Type.Enum.ARRAY:
        case Il2Cpp2.Type.Enum.NARRAY:
          return new Il2Cpp2.Array(pointer.readPointer());
      }
      raise(`couldn't read the value from ${pointer} using an unhandled or unknown type ${type.name} (${type.enumValue}), please file an issue`);
    }
    Il2Cpp2.read = read;
    function write(pointer, value, type) {
      switch (type.enumValue) {
        case Il2Cpp2.Type.Enum.BOOLEAN:
          return pointer.writeS8(+value);
        case Il2Cpp2.Type.Enum.BYTE:
          return pointer.writeS8(value);
        case Il2Cpp2.Type.Enum.UBYTE:
          return pointer.writeU8(value);
        case Il2Cpp2.Type.Enum.SHORT:
          return pointer.writeS16(value);
        case Il2Cpp2.Type.Enum.USHORT:
          return pointer.writeU16(value);
        case Il2Cpp2.Type.Enum.INT:
          return pointer.writeS32(value);
        case Il2Cpp2.Type.Enum.UINT:
          return pointer.writeU32(value);
        case Il2Cpp2.Type.Enum.CHAR:
          return pointer.writeU16(value);
        case Il2Cpp2.Type.Enum.LONG:
          return pointer.writeS64(value);
        case Il2Cpp2.Type.Enum.ULONG:
          return pointer.writeU64(value);
        case Il2Cpp2.Type.Enum.FLOAT:
          return pointer.writeFloat(value);
        case Il2Cpp2.Type.Enum.DOUBLE:
          return pointer.writeDouble(value);
        case Il2Cpp2.Type.Enum.NINT:
        case Il2Cpp2.Type.Enum.NUINT:
        case Il2Cpp2.Type.Enum.POINTER:
        case Il2Cpp2.Type.Enum.STRING:
        case Il2Cpp2.Type.Enum.ARRAY:
        case Il2Cpp2.Type.Enum.NARRAY:
          return pointer.writePointer(value);
        case Il2Cpp2.Type.Enum.VALUE_TYPE:
          return Memory.copy(pointer, value, type.class.valueTypeSize), pointer;
        case Il2Cpp2.Type.Enum.OBJECT:
        case Il2Cpp2.Type.Enum.CLASS:
        case Il2Cpp2.Type.Enum.GENERIC_INSTANCE:
          return value instanceof Il2Cpp2.ValueType ? (Memory.copy(pointer, value, type.class.valueTypeSize), pointer) : pointer.writePointer(value);
      }
      raise(`couldn't write value ${value} to ${pointer} using an unhandled or unknown type ${type.name} (${type.enumValue}), please file an issue`);
    }
    Il2Cpp2.write = write;
    function fromFridaValue(value, type) {
      if (globalThis.Array.isArray(value)) {
        const handle = Memory.alloc(type.class.valueTypeSize);
        const fields = type.class.fields.filter((_) => !_.isStatic);
        for (let i = 0; i < fields.length; i++) {
          const convertedValue = fromFridaValue(value[i], fields[i].type);
          write(handle.add(fields[i].offset).sub(Il2Cpp2.Object.headerSize), convertedValue, fields[i].type);
        }
        return new Il2Cpp2.ValueType(handle, type);
      } else if (value instanceof NativePointer) {
        if (type.isByReference) {
          return new Il2Cpp2.Reference(value, type);
        }
        switch (type.enumValue) {
          case Il2Cpp2.Type.Enum.POINTER:
            return new Il2Cpp2.Pointer(value, type.class.baseType);
          case Il2Cpp2.Type.Enum.STRING:
            return new Il2Cpp2.String(value);
          case Il2Cpp2.Type.Enum.CLASS:
          case Il2Cpp2.Type.Enum.GENERIC_INSTANCE:
          case Il2Cpp2.Type.Enum.OBJECT:
            return new Il2Cpp2.Object(value);
          case Il2Cpp2.Type.Enum.ARRAY:
          case Il2Cpp2.Type.Enum.NARRAY:
            return new Il2Cpp2.Array(value);
          default:
            return value;
        }
      } else if (type.enumValue == Il2Cpp2.Type.Enum.BOOLEAN) {
        return !!value;
      } else if (type.enumValue == Il2Cpp2.Type.Enum.VALUE_TYPE && type.class.isEnum) {
        return fromFridaValue([value], type);
      } else {
        return value;
      }
    }
    Il2Cpp2.fromFridaValue = fromFridaValue;
    function toFridaValue(value) {
      if (typeof value == "boolean") {
        return +value;
      } else if (value instanceof Il2Cpp2.ValueType) {
        if (value.type.class.isEnum) {
          return value.field("value__").value;
        } else {
          const _ = value.type.class.fields.filter((_2) => !_2.isStatic).map((_2) => toFridaValue(_2.bind(value).value));
          return _.length == 0 ? [0] : _;
        }
      } else {
        return value;
      }
    }
    Il2Cpp2.toFridaValue = toFridaValue;
  })(Il2Cpp || (Il2Cpp = {}));
  var Il2Cpp;
  (function(Il2Cpp2) {
    getter(Il2Cpp2, "module", () => {
      return tryModule() ?? raise("Could not find IL2CPP module");
    });
    async function initialize(blocking = false) {
      const module = tryModule() ?? await new Promise((resolve) => {
        const [moduleName, fallbackModuleName] = getExpectedModuleNames();
        const timeout = setTimeout(() => {
          warn(`after 10 seconds, IL2CPP module '${moduleName}' has not been loaded yet, is the app running?`);
        }, 1e4);
        const moduleObserver = Process.attachModuleObserver({
          onAdded(module2) {
            if (module2.name == moduleName || fallbackModuleName && module2.name == fallbackModuleName) {
              clearTimeout(timeout);
              setImmediate(() => {
                resolve(module2);
                moduleObserver.detach();
              });
            }
          }
        });
      });
      Reflect.defineProperty(Il2Cpp2, "module", { value: module });
      if (Il2Cpp2.exports.getCorlib().isNull()) {
        return await new Promise((resolve) => {
          const timeout = setTimeout(() => {
            if (!Il2Cpp2.exports.getCorlib().isNull()) {
              warn(`resuming execution despite IL2CPP initialization not being captured in time, please open an issue as this is suboptimal`);
              interceptor.detach();
              resolve(false);
            }
          }, 1e3);
          const interceptor = Interceptor.attach(Il2Cpp2.exports.initialize, {
            onEnter() {
              clearTimeout(timeout);
            },
            onLeave() {
              interceptor.detach();
              blocking ? resolve(true) : setImmediate(() => resolve(false));
            }
          });
        });
      }
      return false;
    }
    Il2Cpp2.initialize = initialize;
    function tryModule() {
      const [moduleName, fallback] = getExpectedModuleNames();
      return Process.findModuleByName(moduleName) ?? Process.findModuleByName(fallback ?? moduleName) ?? (Process.platform == "darwin" ? Process.findModuleByAddress(DebugSymbol.fromName("il2cpp_init").address) : void 0) ?? void 0;
    }
    function getExpectedModuleNames() {
      if (Il2Cpp2.$config.moduleName) {
        return [Il2Cpp2.$config.moduleName];
      }
      switch (Process.platform) {
        case "linux":
          return [Android.apiLevel ? "libil2cpp.so" : "GameAssembly.so"];
        case "windows":
          return ["GameAssembly.dll"];
        case "darwin":
          return ["UnityFramework", "GameAssembly.dylib"];
      }
      raise(`${Process.platform} is not supported yet`);
    }
  })(Il2Cpp || (Il2Cpp = {}));
  var Il2Cpp;
  (function(Il2Cpp2) {
    function nullable(valueOrNull, klass) {
      const actualClass = typeof valueOrNull == "boolean" ? Il2Cpp2.corlib.class("System.Boolean") : typeof valueOrNull == "number" ? klass ?? Il2Cpp2.corlib.class("System.Int32") : valueOrNull instanceof Int64 ? Il2Cpp2.corlib.class("System.Int64") : valueOrNull instanceof UInt64 ? Il2Cpp2.corlib.class("System.UInt64") : valueOrNull instanceof NativePointer ? klass ?? Il2Cpp2.corlib.class("System.IntPtr") : valueOrNull instanceof Il2Cpp2.ValueType ? valueOrNull.type.class : klass ?? raise(`A class must be specified when constructing a nullable for value '${valueOrNull}'`);
      if (actualClass.isValueType == false) {
        raise(`Cannot create nullable value type out of a reference type '${actualClass.type.name}'`);
      }
      const inflatedClass = Il2Cpp2.corlib.class("System.Nullable`1").inflate(actualClass);
      const struct = new Il2Cpp2.ValueType(Memory.alloc(inflatedClass.valueTypeSize), inflatedClass.type);
      (struct.tryField("hasValue") ?? struct.field("has_value")).value = valueOrNull != null;
      if (valueOrNull != null) {
        struct.field("value").value = valueOrNull;
      }
      return struct;
    }
    Il2Cpp2.nullable = nullable;
  })(Il2Cpp || (Il2Cpp = {}));
  var Il2Cpp;
  (function(Il2Cpp2) {
    async function perform(block, flag = "bind") {
      let attachedThread = null;
      try {
        const isInMainThread = await Il2Cpp2.initialize(flag == "main");
        if (flag == "main" && !isInMainThread) {
          return perform(() => Il2Cpp2.mainThread.schedule(block), "free");
        }
        if (Il2Cpp2.currentThread == null) {
          attachedThread = Il2Cpp2.domain.attach();
        }
        if (flag == "bind" && attachedThread != null) {
          Script.bindWeak(globalThis, () => attachedThread?.detach());
        }
        const result = block();
        return result instanceof Promise ? await result : result;
      } catch (error) {
        Script.nextTick((_) => {
          throw _;
        }, error);
        return Promise.reject(error);
      } finally {
        if (flag == "free" && attachedThread != null) {
          attachedThread.detach();
        }
      }
    }
    Il2Cpp2.perform = perform;
  })(Il2Cpp || (Il2Cpp = {}));
  var Il2Cpp;
  (function(Il2Cpp2) {
    class Tracer {
      /** @internal */
      #state = {
        depth: 0,
        buffer: [],
        history: /* @__PURE__ */ new Set(),
        flush: () => {
          if (this.#state.depth == 0) {
            const message = `
${this.#state.buffer.join("\n")}
`;
            if (this.#verbose) {
              inform(message);
            } else {
              const hash = Checksum.compute("md5", message);
              if (!this.#state.history.has(hash)) {
                this.#state.history.add(hash);
                inform(message);
              }
            }
            this.#state.buffer.length = 0;
          }
        }
      };
      /** @internal */
      #threadId = Il2Cpp2.mainThread.id;
      /** @internal */
      #verbose = false;
      /** @internal */
      #applier;
      /** @internal */
      #targets = [];
      /** @internal */
      #domain;
      /** @internal */
      #assemblies;
      /** @internal */
      #classes;
      /** @internal */
      #methods;
      /** @internal */
      #assemblyFilter;
      /** @internal */
      #classFilter;
      /** @internal */
      #methodFilter;
      /** @internal */
      #parameterFilter;
      constructor(applier) {
        this.#applier = applier;
      }
      /** */
      thread(thread) {
        this.#threadId = thread.id;
        return this;
      }
      /** Determines whether print duplicate logs. */
      verbose(value) {
        this.#verbose = value;
        return this;
      }
      /** Sets the application domain as the place where to find the target methods. */
      domain() {
        this.#domain = Il2Cpp2.domain;
        return this;
      }
      /** Sets the passed `assemblies` as the place where to find the target methods. */
      assemblies(...assemblies) {
        this.#assemblies = assemblies;
        return this;
      }
      /** Sets the passed `classes` as the place where to find the target methods. */
      classes(...classes) {
        this.#classes = classes;
        return this;
      }
      /** Sets the passed `methods` as the target methods. */
      methods(...methods) {
        this.#methods = methods;
        return this;
      }
      /** Filters the assemblies where to find the target methods. */
      filterAssemblies(filter) {
        this.#assemblyFilter = filter;
        return this;
      }
      /** Filters the classes where to find the target methods. */
      filterClasses(filter) {
        this.#classFilter = filter;
        return this;
      }
      /** Filters the target methods. */
      filterMethods(filter) {
        this.#methodFilter = filter;
        return this;
      }
      /** Filters the target methods. */
      filterParameters(filter) {
        this.#parameterFilter = filter;
        return this;
      }
      /** Commits the current changes by finding the target methods. */
      and() {
        const filterMethod = (method) => {
          if (this.#parameterFilter == void 0) {
            this.#targets.push(method);
            return;
          }
          for (const parameter of method.parameters) {
            if (this.#parameterFilter(parameter)) {
              this.#targets.push(method);
              break;
            }
          }
        };
        const filterMethods = (values) => {
          for (const method of values) {
            filterMethod(method);
          }
        };
        const filterClass = (klass) => {
          if (this.#methodFilter == void 0) {
            filterMethods(klass.methods);
            return;
          }
          for (const method of klass.methods) {
            if (this.#methodFilter(method)) {
              filterMethod(method);
            }
          }
        };
        const filterClasses = (values) => {
          for (const klass of values) {
            filterClass(klass);
          }
        };
        const filterAssembly = (assembly) => {
          if (this.#classFilter == void 0) {
            filterClasses(assembly.image.classes);
            return;
          }
          for (const klass of assembly.image.classes) {
            if (this.#classFilter(klass)) {
              filterClass(klass);
            }
          }
        };
        const filterAssemblies = (assemblies) => {
          for (const assembly of assemblies) {
            filterAssembly(assembly);
          }
        };
        const filterDomain = (domain) => {
          if (this.#assemblyFilter == void 0) {
            filterAssemblies(domain.assemblies);
            return;
          }
          for (const assembly of domain.assemblies) {
            if (this.#assemblyFilter(assembly)) {
              filterAssembly(assembly);
            }
          }
        };
        this.#methods ? filterMethods(this.#methods) : this.#classes ? filterClasses(this.#classes) : this.#assemblies ? filterAssemblies(this.#assemblies) : this.#domain ? filterDomain(this.#domain) : void 0;
        this.#assemblies = void 0;
        this.#classes = void 0;
        this.#methods = void 0;
        this.#assemblyFilter = void 0;
        this.#classFilter = void 0;
        this.#methodFilter = void 0;
        this.#parameterFilter = void 0;
        return this;
      }
      /** Starts tracing. */
      attach() {
        for (const target of this.#targets) {
          if (!target.virtualAddress.isNull()) {
            try {
              this.#applier(target, this.#state, this.#threadId);
            } catch (e) {
              switch (e.message) {
                case /unable to intercept function at \w+; please file a bug/.exec(e.message)?.input:
                case "already replaced this function":
                  break;
                default:
                  throw e;
              }
            }
          }
        }
      }
    }
    Il2Cpp2.Tracer = Tracer;
    function trace(parameters = false) {
      const applier = () => (method, state, threadId) => {
        const paddedVirtualAddress = method.relativeVirtualAddress.toString(16).padStart(8, "0");
        Interceptor.attach(method.virtualAddress, {
          onEnter() {
            if (this.threadId == threadId) {
              state.buffer.push(`\x1B[2m0x${paddedVirtualAddress}\x1B[0m ${`\u2502 `.repeat(state.depth++)}\u250C\u2500\x1B[35m${method.class.type.name}::\x1B[1m${method.name}\x1B[0m\x1B[0m`);
            }
          },
          onLeave() {
            if (this.threadId == threadId) {
              state.buffer.push(`\x1B[2m0x${paddedVirtualAddress}\x1B[0m ${`\u2502 `.repeat(--state.depth)}\u2514\u2500\x1B[33m${method.class.type.name}::\x1B[1m${method.name}\x1B[0m\x1B[0m`);
              state.flush();
            }
          }
        });
      };
      const applierWithParameters = () => (method, state, threadId) => {
        const paddedVirtualAddress = method.relativeVirtualAddress.toString(16).padStart(8, "0");
        const parameterStartIndex = +method.nativeSignatureHasInstanceSlot;
        const callback = function(...args) {
          if (this.threadId == threadId) {
            const thisParameter = method.isStatic ? void 0 : new Il2Cpp2.Parameter("this", -1, method.class.type);
            const parameters2 = thisParameter ? [thisParameter].concat(method.parameters) : method.parameters;
            state.buffer.push(`\x1B[2m0x${paddedVirtualAddress}\x1B[0m ${`\u2502 `.repeat(state.depth++)}\u250C\u2500\x1B[35m${method.class.type.name}::\x1B[1m${method.name}\x1B[0m\x1B[0m(${parameters2.map((e) => `\x1B[32m${e.name}\x1B[0m = \x1B[31m${Il2Cpp2.fromFridaValue(args[e.position + parameterStartIndex], e.type)}\x1B[0m`).join(", ")})`);
          }
          const returnValue = method.nativeFunction(...args);
          if (this.threadId == threadId) {
            state.buffer.push(`\x1B[2m0x${paddedVirtualAddress}\x1B[0m ${`\u2502 `.repeat(--state.depth)}\u2514\u2500\x1B[33m${method.class.type.name}::\x1B[1m${method.name}\x1B[0m\x1B[0m${returnValue == void 0 ? "" : ` = \x1B[36m${Il2Cpp2.fromFridaValue(returnValue, method.returnType)}`}\x1B[0m`);
            state.flush();
          }
          return returnValue;
        };
        method.revert();
        const nativeCallback = new NativeCallback(callback, method.returnType.fridaAlias, method.fridaSignature);
        Interceptor.replace(method.virtualAddress, nativeCallback);
      };
      return new Il2Cpp2.Tracer(parameters ? applierWithParameters() : applier());
    }
    Il2Cpp2.trace = trace;
    function backtrace(mode) {
      const methods = Il2Cpp2.domain.assemblies.flatMap((_) => _.image.classes.flatMap((_2) => _2.methods.filter((_3) => !_3.virtualAddress.isNull()))).sort((_, __) => _.virtualAddress.compare(__.virtualAddress));
      const searchInsert = (target) => {
        let left = 0;
        let right = methods.length - 1;
        while (left <= right) {
          const pivot = Math.floor((left + right) / 2);
          const comparison = methods[pivot].virtualAddress.compare(target);
          if (comparison == 0) {
            return methods[pivot];
          } else if (comparison > 0) {
            right = pivot - 1;
          } else {
            left = pivot + 1;
          }
        }
        return methods[right];
      };
      const applier = () => (method, state, threadId) => {
        Interceptor.attach(method.virtualAddress, function() {
          if (this.threadId == threadId) {
            const handles = globalThis.Thread.backtrace(this.context, mode);
            handles.unshift(method.virtualAddress);
            for (const handle of handles) {
              if (handle.compare(Il2Cpp2.module.base) > 0 && handle.compare(Il2Cpp2.module.base.add(Il2Cpp2.module.size)) < 0) {
                const method2 = searchInsert(handle);
                if (method2) {
                  const offset = handle.sub(method2.virtualAddress);
                  if (offset.compare(4095) < 0) {
                    state.buffer.push(`\x1B[2m0x${method2.relativeVirtualAddress.toString(16).padStart(8, "0")}\x1B[0m\x1B[2m+0x${offset.toString(16).padStart(3, `0`)}\x1B[0m ${method2.class.type.name}::\x1B[1m${method2.name}\x1B[0m`);
                  }
                }
              }
            }
            state.flush();
          }
        });
      };
      return new Il2Cpp2.Tracer(applier());
    }
    Il2Cpp2.backtrace = backtrace;
  })(Il2Cpp || (Il2Cpp = {}));
  var Il2Cpp;
  (function(Il2Cpp2) {
    class Array2 extends NativeStruct {
      /** Gets the Il2CppArray struct size, possibly equal to `Process.pointerSize * 4`. */
      static get headerSize() {
        return Il2Cpp2.corlib.class("System.Array").instanceSize;
      }
      /** @internal Gets a pointer to the first element of the current array. */
      get elements() {
        const array2 = Il2Cpp2.string("vfsfitvnm").object.method("ToCharArray", 0).invoke();
        const offset = Memory.scanSync(array2.handle, 255, "76 00 66 00 73 00 66 00 69 00 74 00 76 00 6e 00 6d 00")[0]?.address?.sub(array2.handle) ?? raise("couldn't find the elements offset in the native array struct");
        getter(Il2Cpp2.Array.prototype, "elements", function() {
          return new Il2Cpp2.Pointer(this.handle.add(offset), this.elementType);
        }, lazy);
        return this.elements;
      }
      /** Gets the size of the object encompassed by the current array. */
      get elementSize() {
        return this.elementType.class.arrayElementSize;
      }
      /** Gets the type of the object encompassed by the current array. */
      get elementType() {
        return this.object.class.type.class.baseType;
      }
      /** Gets the total number of elements in all the dimensions of the current array. */
      get length() {
        return Il2Cpp2.exports.arrayGetLength(this);
      }
      /** Gets the encompassing object of the current array. */
      get object() {
        return new Il2Cpp2.Object(this);
      }
      /** Gets the element at the specified index of the current array. */
      get(index) {
        if (index < 0 || index >= this.length) {
          raise(`cannot get element at index ${index} as the array length is ${this.length}`);
        }
        return this.elements.get(index);
      }
      /** Sets the element at the specified index of the current array. */
      set(index, value) {
        if (index < 0 || index >= this.length) {
          raise(`cannot set element at index ${index} as the array length is ${this.length}`);
        }
        this.elements.set(index, value);
      }
      /** */
      toString() {
        return this.isNull() ? "null" : `[${this.elements.read(this.length, 0)}]`;
      }
      /** Iterable. */
      *[Symbol.iterator]() {
        for (let i = 0; i < this.length; i++) {
          yield this.elements.get(i);
        }
      }
    }
    __decorate([
      lazy
    ], Array2.prototype, "elementSize", null);
    __decorate([
      lazy
    ], Array2.prototype, "elementType", null);
    __decorate([
      lazy
    ], Array2.prototype, "length", null);
    __decorate([
      lazy
    ], Array2.prototype, "object", null);
    __decorate([
      lazy
    ], Array2, "headerSize", null);
    Il2Cpp2.Array = Array2;
    function array(klass, lengthOrElements) {
      const length = typeof lengthOrElements == "number" ? lengthOrElements : lengthOrElements.length;
      const array2 = new Il2Cpp2.Array(Il2Cpp2.exports.arrayNew(klass, length));
      if (globalThis.Array.isArray(lengthOrElements)) {
        array2.elements.write(lengthOrElements);
      }
      return array2;
    }
    Il2Cpp2.array = array;
  })(Il2Cpp || (Il2Cpp = {}));
  var Il2Cpp;
  (function(Il2Cpp2) {
    let Assembly = class Assembly extends NativeStruct {
      /** Gets the image of this assembly. */
      get image() {
        if (Il2Cpp2.exports.assemblyGetImage.isNull()) {
          const runtimeModule = this.object.tryMethod("GetType", 1)?.invoke(Il2Cpp2.string("<Module>"))?.asNullable()?.tryMethod("get_Module")?.invoke() ?? this.object.tryMethod("GetModules", 1)?.invoke(false)?.get(0) ?? raise(`couldn't find the runtime module object of assembly ${this.name}`);
          return new Il2Cpp2.Image(runtimeModule.field("_impl").value);
        }
        return new Il2Cpp2.Image(Il2Cpp2.exports.assemblyGetImage(this));
      }
      /** Gets the name of this assembly. */
      get name() {
        return this.image.name.replace(".dll", "");
      }
      /** Gets the encompassing object of the current assembly. */
      get object() {
        for (const _ of Il2Cpp2.domain.object.method("GetAssemblies", 1).invoke(false)) {
          if (_.field("_mono_assembly").value.equals(this)) {
            return _;
          }
        }
        raise("couldn't find the object of the native assembly struct");
      }
    };
    __decorate([
      lazy
    ], Assembly.prototype, "name", null);
    __decorate([
      lazy
    ], Assembly.prototype, "object", null);
    Assembly = __decorate([
      recycle
    ], Assembly);
    Il2Cpp2.Assembly = Assembly;
  })(Il2Cpp || (Il2Cpp = {}));
  var Il2Cpp;
  (function(Il2Cpp2) {
    let Class = class Class extends NativeStruct {
      /** Gets the actual size of the instance of the current class. */
      get actualInstanceSize() {
        const SystemString = Il2Cpp2.corlib.class("System.String");
        const offset = SystemString.handle.offsetOf((_) => _.readInt() == SystemString.instanceSize - 2) ?? raise("couldn't find the actual instance size offset in the native class struct");
        getter(Il2Cpp2.Class.prototype, "actualInstanceSize", function() {
          return this.handle.add(offset).readS32();
        }, lazy);
        return this.actualInstanceSize;
      }
      /** Gets the array class which encompass the current class. */
      get arrayClass() {
        return new Il2Cpp2.Class(Il2Cpp2.exports.classGetArrayClass(this, 1));
      }
      /** Gets the size of the object encompassed by the current array class. */
      get arrayElementSize() {
        return Il2Cpp2.exports.classGetArrayElementSize(this);
      }
      /** Gets the name of the assembly in which the current class is defined. */
      get assemblyName() {
        return Il2Cpp2.exports.classGetAssemblyName(this).readUtf8String().replace(".dll", "");
      }
      /** Gets the class that declares the current nested class. */
      get declaringClass() {
        return new Il2Cpp2.Class(Il2Cpp2.exports.classGetDeclaringType(this)).asNullable();
      }
      /** Gets the encompassed type of this array, reference, pointer or enum type. */
      get baseType() {
        return new Il2Cpp2.Type(Il2Cpp2.exports.classGetBaseType(this)).asNullable();
      }
      /** Gets the class of the object encompassed or referred to by the current array, pointer or reference class. */
      get elementClass() {
        return new Il2Cpp2.Class(Il2Cpp2.exports.classGetElementClass(this)).asNullable();
      }
      /** Gets the fields of the current class. */
      get fields() {
        return readNativeIterator((_) => Il2Cpp2.exports.classGetFields(this, _)).map((_) => new Il2Cpp2.Field(_));
      }
      /** Gets the flags of the current class. */
      get flags() {
        return Il2Cpp2.exports.classGetFlags(this);
      }
      /** Gets the full name (namespace + name) of the current class. */
      get fullName() {
        return this.namespace ? `${this.namespace}.${this.name}` : this.name;
      }
      /** Gets the generic class of the current class if the current class is inflated. */
      get genericClass() {
        const klass = this.image.tryClass(this.fullName)?.asNullable();
        return klass?.equals(this) ? null : klass ?? null;
      }
      /** Gets the generics parameters of this generic class. */
      get generics() {
        if (!this.isGeneric && !this.isInflated) {
          return [];
        }
        const types = this.type.object.method("GetGenericArguments").invoke();
        return globalThis.Array.from(types).map((_) => new Il2Cpp2.Class(Il2Cpp2.exports.classFromObject(_)));
      }
      /** Determines whether the GC has tracking references to the current class instances. */
      get hasReferences() {
        return !!Il2Cpp2.exports.classHasReferences(this);
      }
      /** Determines whether ther current class has a valid static constructor. */
      get hasStaticConstructor() {
        const staticConstructor = this.tryMethod(".cctor");
        return staticConstructor != null && !staticConstructor.virtualAddress.isNull();
      }
      /** Gets the image in which the current class is defined. */
      get image() {
        return new Il2Cpp2.Image(Il2Cpp2.exports.classGetImage(this));
      }
      /** Gets the size of the instance of the current class. */
      get instanceSize() {
        return Il2Cpp2.exports.classGetInstanceSize(this);
      }
      /** Determines whether the current class is abstract. */
      get isAbstract() {
        return !!Il2Cpp2.exports.classIsAbstract(this);
      }
      /** Determines whether the current class is blittable. */
      get isBlittable() {
        return !!Il2Cpp2.exports.classIsBlittable(this);
      }
      /** Determines whether the current class is an enumeration. */
      get isEnum() {
        return !!Il2Cpp2.exports.classIsEnum(this);
      }
      /** Determines whether the current class is a generic one. */
      get isGeneric() {
        return !!Il2Cpp2.exports.classIsGeneric(this);
      }
      /** Determines whether the current class is inflated. */
      get isInflated() {
        return !!Il2Cpp2.exports.classIsInflated(this);
      }
      /** Determines whether the current class is an interface. */
      get isInterface() {
        return !!Il2Cpp2.exports.classIsInterface(this);
      }
      /** Determines whether the current class is a struct. */
      get isStruct() {
        return this.isValueType && !this.isEnum;
      }
      /** Determines whether the current class is a value type. */
      get isValueType() {
        return !!Il2Cpp2.exports.classIsValueType(this);
      }
      /** Gets the interfaces implemented or inherited by the current class. */
      get interfaces() {
        return readNativeIterator((_) => Il2Cpp2.exports.classGetInterfaces(this, _)).map((_) => new Il2Cpp2.Class(_));
      }
      /** Gets the methods implemented by the current class. */
      get methods() {
        return readNativeIterator((_) => Il2Cpp2.exports.classGetMethods(this, _)).map((_) => new Il2Cpp2.Method(_));
      }
      /** Gets the name of the current class. */
      get name() {
        return Il2Cpp2.exports.classGetName(this).readUtf8String();
      }
      /** Gets the namespace of the current class. */
      get namespace() {
        return Il2Cpp2.exports.classGetNamespace(this).readUtf8String() || void 0;
      }
      /** Gets the classes nested inside the current class. */
      get nestedClasses() {
        return readNativeIterator((_) => Il2Cpp2.exports.classGetNestedClasses(this, _)).map((_) => new Il2Cpp2.Class(_));
      }
      /** Gets the class from which the current class directly inherits. */
      get parent() {
        return new Il2Cpp2.Class(Il2Cpp2.exports.classGetParent(this)).asNullable();
      }
      /** Gets the pointer class of the current class. */
      get pointerClass() {
        return new Il2Cpp2.Class(Il2Cpp2.exports.classFromObject(this.type.object.method("MakePointerType").invoke()));
      }
      /** Gets the rank (number of dimensions) of the current array class. */
      get rank() {
        let rank = 0;
        const name = this.name;
        for (let i = this.name.length - 1; i > 0; i--) {
          const c = name[i];
          if (c == "]")
            rank++;
          else if (c == "[" || rank == 0)
            break;
          else if (c == ",")
            rank++;
          else
            break;
        }
        return rank;
      }
      /** Gets a pointer to the static fields of the current class. */
      get staticFieldsData() {
        return Il2Cpp2.exports.classGetStaticFieldData(this);
      }
      /** Gets the size of the instance - as a value type - of the current class. */
      get valueTypeSize() {
        return Il2Cpp2.exports.classGetValueTypeSize(this, NULL);
      }
      /** Gets the type of the current class. */
      get type() {
        return new Il2Cpp2.Type(Il2Cpp2.exports.classGetType(this));
      }
      /** Allocates a new object of the current class. */
      alloc() {
        return new Il2Cpp2.Object(Il2Cpp2.exports.objectNew(this));
      }
      /** Gets the field identified by the given name. */
      field(name) {
        return this.tryField(name) ?? raise(`couldn't find field ${name} in class ${this.type.name}`);
      }
      /** Gets the hierarchy of the current class. */
      *hierarchy(options) {
        let klass = options?.includeCurrent ?? true ? this : this.parent;
        while (klass) {
          yield klass;
          klass = klass.parent;
        }
      }
      /** Builds a generic instance of the current generic class. */
      inflate(...classes) {
        if (!this.isGeneric) {
          raise(`cannot inflate class ${this.type.name} as it has no generic parameters`);
        }
        if (this.generics.length != classes.length) {
          raise(`cannot inflate class ${this.type.name} as it needs ${this.generics.length} generic parameter(s), not ${classes.length}`);
        }
        const types = classes.map((_) => _.type.object);
        const typeArray = Il2Cpp2.array(Il2Cpp2.corlib.class("System.Type"), types);
        const inflatedType = this.type.object.method("MakeGenericType", 1).invoke(typeArray);
        return new Il2Cpp2.Class(Il2Cpp2.exports.classFromObject(inflatedType));
      }
      /** Calls the static constructor of the current class. */
      initialize() {
        Il2Cpp2.exports.classInitialize(this);
        return this;
      }
      /** Determines whether an instance of `other` class can be assigned to a variable of the current type. */
      isAssignableFrom(other) {
        return !!Il2Cpp2.exports.classIsAssignableFrom(this, other);
      }
      /** Determines whether the current class derives from `other` class. */
      isSubclassOf(other, checkInterfaces) {
        return !!Il2Cpp2.exports.classIsSubclassOf(this, other, +checkInterfaces);
      }
      /** Gets the method identified by the given name and parameter count. */
      method(name, parameterCount = -1) {
        return this.tryMethod(name, parameterCount) ?? raise(`couldn't find method ${name} in class ${this.type.name}`);
      }
      /** Gets the nested class with the given name. */
      nested(name) {
        return this.tryNested(name) ?? raise(`couldn't find nested class ${name} in class ${this.type.name}`);
      }
      /** Allocates a new object of the current class and calls its default constructor. */
      new() {
        const object = this.alloc();
        const exceptionArray = Memory.alloc(Process.pointerSize);
        Il2Cpp2.exports.objectInitialize(object, exceptionArray);
        const exception = exceptionArray.readPointer();
        if (!exception.isNull()) {
          raise(new Il2Cpp2.Object(exception).toString());
        }
        return object;
      }
      /** Gets the field with the given name. */
      tryField(name) {
        return new Il2Cpp2.Field(Il2Cpp2.exports.classGetFieldFromName(this, Memory.allocUtf8String(name))).asNullable();
      }
      /** Gets the method with the given name and parameter count. */
      tryMethod(name, parameterCount = -1) {
        return new Il2Cpp2.Method(Il2Cpp2.exports.classGetMethodFromName(this, Memory.allocUtf8String(name), parameterCount)).asNullable();
      }
      /** Gets the nested class with the given name. */
      tryNested(name) {
        return this.nestedClasses.find((_) => _.name == name);
      }
      /** */
      toString() {
        const inherited = [this.parent].concat(this.interfaces);
        return `// ${this.assemblyName}
${this.isEnum ? `enum` : this.isStruct ? `struct` : this.isInterface ? `interface` : `class`} ${this.type.name}${inherited ? ` : ${inherited.map((_) => _?.type.name).join(`, `)}` : ``}
{
    ${this.fields.join(`
    `)}
    ${this.methods.join(`
    `)}
}`;
      }
      /** Executes a callback for every defined class. */
      static enumerate(block) {
        const callback = new NativeCallback((_) => block(new Il2Cpp2.Class(_)), "void", ["pointer", "pointer"]);
        return Il2Cpp2.exports.classForEach(callback, NULL);
      }
    };
    __decorate([
      lazy
    ], Class.prototype, "arrayClass", null);
    __decorate([
      lazy
    ], Class.prototype, "arrayElementSize", null);
    __decorate([
      lazy
    ], Class.prototype, "assemblyName", null);
    __decorate([
      lazy
    ], Class.prototype, "declaringClass", null);
    __decorate([
      lazy
    ], Class.prototype, "baseType", null);
    __decorate([
      lazy
    ], Class.prototype, "elementClass", null);
    __decorate([
      lazy
    ], Class.prototype, "fields", null);
    __decorate([
      lazy
    ], Class.prototype, "flags", null);
    __decorate([
      lazy
    ], Class.prototype, "fullName", null);
    __decorate([
      lazy
    ], Class.prototype, "generics", null);
    __decorate([
      lazy
    ], Class.prototype, "hasReferences", null);
    __decorate([
      lazy
    ], Class.prototype, "hasStaticConstructor", null);
    __decorate([
      lazy
    ], Class.prototype, "image", null);
    __decorate([
      lazy
    ], Class.prototype, "instanceSize", null);
    __decorate([
      lazy
    ], Class.prototype, "isAbstract", null);
    __decorate([
      lazy
    ], Class.prototype, "isBlittable", null);
    __decorate([
      lazy
    ], Class.prototype, "isEnum", null);
    __decorate([
      lazy
    ], Class.prototype, "isGeneric", null);
    __decorate([
      lazy
    ], Class.prototype, "isInflated", null);
    __decorate([
      lazy
    ], Class.prototype, "isInterface", null);
    __decorate([
      lazy
    ], Class.prototype, "isValueType", null);
    __decorate([
      lazy
    ], Class.prototype, "interfaces", null);
    __decorate([
      lazy
    ], Class.prototype, "methods", null);
    __decorate([
      lazy
    ], Class.prototype, "name", null);
    __decorate([
      lazy
    ], Class.prototype, "namespace", null);
    __decorate([
      lazy
    ], Class.prototype, "nestedClasses", null);
    __decorate([
      lazy
    ], Class.prototype, "parent", null);
    __decorate([
      lazy
    ], Class.prototype, "pointerClass", null);
    __decorate([
      lazy
    ], Class.prototype, "rank", null);
    __decorate([
      lazy
    ], Class.prototype, "staticFieldsData", null);
    __decorate([
      lazy
    ], Class.prototype, "valueTypeSize", null);
    __decorate([
      lazy
    ], Class.prototype, "type", null);
    Class = __decorate([
      recycle
    ], Class);
    Il2Cpp2.Class = Class;
  })(Il2Cpp || (Il2Cpp = {}));
  var Il2Cpp;
  (function(Il2Cpp2) {
    function delegate(klass, block) {
      const SystemDelegate = Il2Cpp2.corlib.class("System.Delegate");
      const SystemMulticastDelegate = Il2Cpp2.corlib.class("System.MulticastDelegate");
      if (!SystemDelegate.isAssignableFrom(klass)) {
        raise(`cannot create a delegate for ${klass.type.name} as it's a non-delegate class`);
      }
      if (klass.equals(SystemDelegate) || klass.equals(SystemMulticastDelegate)) {
        raise(`cannot create a delegate for neither ${SystemDelegate.type.name} nor ${SystemMulticastDelegate.type.name}, use a subclass instead`);
      }
      const delegate2 = klass.alloc();
      const key = delegate2.handle.toString();
      const Invoke = delegate2.tryMethod("Invoke") ?? raise(`cannot create a delegate for ${klass.type.name}, there is no Invoke method`);
      delegate2.method(".ctor").invoke(delegate2, Invoke.handle);
      const callback = Invoke.wrap(block);
      delegate2.field("method_ptr").value = callback;
      delegate2.field("invoke_impl").value = callback;
      Il2Cpp2._callbacksToKeepAlive[key] = callback;
      return delegate2;
    }
    Il2Cpp2.delegate = delegate;
    Il2Cpp2._callbacksToKeepAlive = {};
  })(Il2Cpp || (Il2Cpp = {}));
  var Il2Cpp;
  (function(Il2Cpp2) {
    let Domain = class Domain extends NativeStruct {
      /** Gets the assemblies that have been loaded into the execution context of the application domain. */
      get assemblies() {
        let handles = readNativeList((_) => Il2Cpp2.exports.domainGetAssemblies(this, _));
        if (handles.length == 0) {
          const assemblyObjects = this.object.method("GetAssemblies").overload().invoke();
          handles = globalThis.Array.from(assemblyObjects).map((_) => _.field("_mono_assembly").value);
        }
        return handles.map((_) => new Il2Cpp2.Assembly(_));
      }
      /** Gets the encompassing object of the application domain. */
      get object() {
        return Il2Cpp2.corlib.class("System.AppDomain").method("get_CurrentDomain").invoke();
      }
      /** Opens and loads the assembly with the given name. */
      assembly(name) {
        return this.tryAssembly(name) ?? raise(`couldn't find assembly ${name}`);
      }
      /** Attached a new thread to the application domain. */
      attach() {
        return new Il2Cpp2.Thread(Il2Cpp2.exports.threadAttach(this));
      }
      /** Opens and loads the assembly with the given name. */
      tryAssembly(name) {
        return new Il2Cpp2.Assembly(Il2Cpp2.exports.domainGetAssemblyFromName(this, Memory.allocUtf8String(name))).asNullable();
      }
    };
    __decorate([
      lazy
    ], Domain.prototype, "assemblies", null);
    __decorate([
      lazy
    ], Domain.prototype, "object", null);
    Domain = __decorate([
      recycle
    ], Domain);
    Il2Cpp2.Domain = Domain;
    getter(Il2Cpp2, "domain", () => {
      return new Il2Cpp2.Domain(Il2Cpp2.exports.domainGet());
    }, lazy);
  })(Il2Cpp || (Il2Cpp = {}));
  var Il2Cpp;
  (function(Il2Cpp2) {
    class Field extends NativeStruct {
      /** Gets the class in which this field is defined. */
      get class() {
        return new Il2Cpp2.Class(Il2Cpp2.exports.fieldGetClass(this));
      }
      /** Gets the flags of the current field. */
      get flags() {
        return Il2Cpp2.exports.fieldGetFlags(this);
      }
      /** Determines whether this field value is known at compile time. */
      get isLiteral() {
        return (this.flags & 64) != 0;
      }
      /** Determines whether this field is static. */
      get isStatic() {
        return (this.flags & 16) != 0;
      }
      /** Determines whether this field is thread static. */
      get isThreadStatic() {
        const offset = Il2Cpp2.corlib.class("System.AppDomain").field("type_resolve_in_progress").offset;
        getter(Il2Cpp2.Field.prototype, "isThreadStatic", function() {
          return this.offset == offset;
        }, lazy);
        return this.isThreadStatic;
      }
      /** Gets the access modifier of this field. */
      get modifier() {
        switch (this.flags & 7) {
          case 1:
            return "private";
          case 2:
            return "private protected";
          case 3:
            return "internal";
          case 4:
            return "protected";
          case 5:
            return "protected internal";
          case 6:
            return "public";
        }
      }
      /** Gets the name of this field. */
      get name() {
        return Il2Cpp2.exports.fieldGetName(this).readUtf8String();
      }
      /** Gets the offset of this field, calculated as the difference with its owner virtual address. */
      get offset() {
        return Il2Cpp2.exports.fieldGetOffset(this);
      }
      /** Gets the type of this field. */
      get type() {
        return new Il2Cpp2.Type(Il2Cpp2.exports.fieldGetType(this));
      }
      /** Gets the value of this field. */
      get value() {
        if (!this.isStatic) {
          raise(`cannot access instance field ${this.class.type.name}::${this.name} from a class, use an object instead`);
        }
        const handle = Memory.alloc(Process.pointerSize);
        Il2Cpp2.exports.fieldGetStaticValue(this.handle, handle);
        return Il2Cpp2.read(handle, this.type);
      }
      /** Sets the value of this field. Thread static or literal values cannot be altered yet. */
      set value(value) {
        if (!this.isStatic) {
          raise(`cannot access instance field ${this.class.type.name}::${this.name} from a class, use an object instead`);
        }
        if (this.isThreadStatic || this.isLiteral) {
          raise(`cannot write the value of field ${this.name} as it's thread static or literal`);
        }
        const handle = (
          // pointer-like values should be passed as-is, but boxed
          // value types (primitives included) must be unboxed first
          value instanceof Il2Cpp2.Object && this.type.class.isValueType ? value.unbox() : value instanceof NativeStruct ? value.handle : value instanceof NativePointer ? value : Il2Cpp2.write(Memory.alloc(this.type.class.valueTypeSize), value, this.type)
        );
        Il2Cpp2.exports.fieldSetStaticValue(this.handle, handle);
      }
      /** */
      toString() {
        return `${this.isThreadStatic ? `[ThreadStatic] ` : ``}${this.isStatic ? `static ` : ``}${this.type.name} ${this.name}${this.isLiteral ? ` = ${this.type.class.isEnum ? Il2Cpp2.read(this.value.handle, this.type.class.baseType) : this.value}` : ``};${this.isThreadStatic || this.isLiteral ? `` : ` // 0x${this.offset.toString(16)}`}`;
      }
      /**
       * @internal
       * Binds the current field to a {@link Il2Cpp.Object} or a
       * {@link Il2Cpp.ValueType} (also known as *instances*), so that it is
       * possible to retrieve its value - see {@link Il2Cpp.Field.value} for
       * details. \
       * Binding a static field is forbidden.
       */
      bind(instance) {
        if (this.isStatic) {
          raise(`cannot bind static field ${this.class.type.name}::${this.name} to an instance`);
        }
        const offset = this.offset - (instance instanceof Il2Cpp2.ValueType ? Il2Cpp2.Object.headerSize : 0);
        return new Proxy(this, {
          get(target, property) {
            if (property == "value") {
              return Il2Cpp2.read(instance.handle.add(offset), target.type);
            }
            return Reflect.get(target, property);
          },
          set(target, property, value) {
            if (property == "value") {
              Il2Cpp2.write(instance.handle.add(offset), value, target.type);
              return true;
            }
            return Reflect.set(target, property, value);
          }
        });
      }
    }
    __decorate([
      lazy
    ], Field.prototype, "class", null);
    __decorate([
      lazy
    ], Field.prototype, "flags", null);
    __decorate([
      lazy
    ], Field.prototype, "isLiteral", null);
    __decorate([
      lazy
    ], Field.prototype, "isStatic", null);
    __decorate([
      lazy
    ], Field.prototype, "isThreadStatic", null);
    __decorate([
      lazy
    ], Field.prototype, "modifier", null);
    __decorate([
      lazy
    ], Field.prototype, "name", null);
    __decorate([
      lazy
    ], Field.prototype, "offset", null);
    __decorate([
      lazy
    ], Field.prototype, "type", null);
    Il2Cpp2.Field = Field;
  })(Il2Cpp || (Il2Cpp = {}));
  var Il2Cpp;
  (function(Il2Cpp2) {
    class GCHandle {
      handle;
      /** @internal */
      constructor(handle) {
        this.handle = handle;
      }
      /** Gets the object associated to this handle. */
      get target() {
        return new Il2Cpp2.Object(Il2Cpp2.exports.gcHandleGetTarget(this.handle)).asNullable();
      }
      /** Frees this handle. */
      free() {
        return Il2Cpp2.exports.gcHandleFree(this.handle);
      }
    }
    Il2Cpp2.GCHandle = GCHandle;
  })(Il2Cpp || (Il2Cpp = {}));
  var Il2Cpp;
  (function(Il2Cpp2) {
    let Image = class Image extends NativeStruct {
      /** Gets the assembly in which the current image is defined. */
      get assembly() {
        return new Il2Cpp2.Assembly(Il2Cpp2.exports.imageGetAssembly(this));
      }
      /** Gets the amount of classes defined in this image. */
      get classCount() {
        if (Il2Cpp2.exports.imageGetClassCount.isNull()) {
          return this.classes.length;
        } else {
          return Il2Cpp2.exports.imageGetClassCount(this);
        }
      }
      /** Gets the classes defined in this image. */
      get classes() {
        if (Il2Cpp2.exports.imageGetClass.isNull()) {
          const types = this.assembly.object.method("GetTypes").invoke(false);
          const classes = globalThis.Array.from(types, (_) => new Il2Cpp2.Class(Il2Cpp2.exports.classFromObject(_)));
          const Module2 = this.tryClass("<Module>");
          if (Module2) {
            classes.unshift(Module2);
          }
          return classes;
        } else {
          return globalThis.Array.from(globalThis.Array(this.classCount), (_, i) => new Il2Cpp2.Class(Il2Cpp2.exports.imageGetClass(this, i)));
        }
      }
      /** Gets the name of this image. */
      get name() {
        return Il2Cpp2.exports.imageGetName(this).readUtf8String();
      }
      /** Gets the class with the specified name defined in this image. */
      class(name) {
        return this.tryClass(name) ?? raise(`couldn't find class ${name} in assembly ${this.name}`);
      }
      /** Gets the class with the specified name defined in this image. */
      tryClass(name) {
        const dotIndex = name.lastIndexOf(".");
        const classNamespace = Memory.allocUtf8String(dotIndex == -1 ? "" : name.slice(0, dotIndex));
        const className = Memory.allocUtf8String(name.slice(dotIndex + 1));
        return new Il2Cpp2.Class(Il2Cpp2.exports.classFromName(this, classNamespace, className)).asNullable();
      }
    };
    __decorate([
      lazy
    ], Image.prototype, "assembly", null);
    __decorate([
      lazy
    ], Image.prototype, "classCount", null);
    __decorate([
      lazy
    ], Image.prototype, "classes", null);
    __decorate([
      lazy
    ], Image.prototype, "name", null);
    Image = __decorate([
      recycle
    ], Image);
    Il2Cpp2.Image = Image;
    getter(Il2Cpp2, "corlib", () => {
      return new Il2Cpp2.Image(Il2Cpp2.exports.getCorlib());
    }, lazy);
  })(Il2Cpp || (Il2Cpp = {}));
  var Il2Cpp;
  (function(Il2Cpp2) {
    class MemorySnapshot extends NativeStruct {
      /** Captures a memory snapshot. */
      static capture() {
        return new Il2Cpp2.MemorySnapshot();
      }
      /** Creates a memory snapshot with the given handle. */
      constructor(handle = Il2Cpp2.exports.memorySnapshotCapture()) {
        super(handle);
      }
      /** Gets any initialized class. */
      get classes() {
        return readNativeIterator((_) => Il2Cpp2.exports.memorySnapshotGetClasses(this, _)).map((_) => new Il2Cpp2.Class(_));
      }
      /** Gets the objects tracked by this memory snapshot. */
      get objects() {
        return readNativeList((_) => Il2Cpp2.exports.memorySnapshotGetObjects(this, _)).filter((_) => !_.isNull()).map((_) => new Il2Cpp2.Object(_));
      }
      /** Frees this memory snapshot. */
      free() {
        Il2Cpp2.exports.memorySnapshotFree(this);
      }
    }
    __decorate([
      lazy
    ], MemorySnapshot.prototype, "classes", null);
    __decorate([
      lazy
    ], MemorySnapshot.prototype, "objects", null);
    Il2Cpp2.MemorySnapshot = MemorySnapshot;
    function memorySnapshot(block) {
      const memorySnapshot2 = Il2Cpp2.MemorySnapshot.capture();
      const result = block(memorySnapshot2);
      memorySnapshot2.free();
      return result;
    }
    Il2Cpp2.memorySnapshot = memorySnapshot;
  })(Il2Cpp || (Il2Cpp = {}));
  var Il2Cpp;
  (function(Il2Cpp2) {
    class Method extends NativeStruct {
      /** Gets the class in which this method is defined. */
      get class() {
        return new Il2Cpp2.Class(Il2Cpp2.exports.methodGetClass(this));
      }
      /** Gets the flags of the current method. */
      get flags() {
        return Il2Cpp2.exports.methodGetFlags(this, NULL);
      }
      /** Gets the implementation flags of the current method. */
      get implementationFlags() {
        const implementationFlagsPointer = Memory.alloc(Process.pointerSize);
        Il2Cpp2.exports.methodGetFlags(this, implementationFlagsPointer);
        return implementationFlagsPointer.readU32();
      }
      /** */
      get fridaSignature() {
        const types = [];
        for (const parameter of this.parameters) {
          types.push(parameter.type.fridaAlias);
        }
        if (this.nativeSignatureHasInstanceSlot) {
          types.unshift("pointer");
        }
        if (this.isInflated) {
          types.push("pointer");
        }
        return types;
      }
      /** Gets the generic parameters of this generic method. */
      get generics() {
        if (!this.isGeneric) {
          return [];
        }
        const types = this.object.method("GetGenericArguments").invoke();
        return globalThis.Array.from(types).map((_) => new Il2Cpp2.Class(Il2Cpp2.exports.classFromObject(_)));
      }
      /** Determines whether this method is external. */
      get isExternal() {
        return (this.implementationFlags & 4096) != 0;
      }
      /** Determines whether this method is generic. */
      get isGeneric() {
        return !!Il2Cpp2.exports.methodIsGeneric(this);
      }
      /** Determines whether this method is inflated (generic with a concrete type parameter). */
      get isInflated() {
        return !!Il2Cpp2.exports.methodIsInflated(this);
      }
      /** Determines whether this method is static. */
      get isStatic() {
        return !Il2Cpp2.exports.methodIsInstance(this);
      }
      /** Determines whether this method is synchronized. */
      get isSynchronized() {
        return (this.implementationFlags & 32) != 0;
      }
      /** Gets the access modifier of this method. */
      get modifier() {
        switch (this.flags & 7) {
          case 1:
            return "private";
          case 2:
            return "private protected";
          case 3:
            return "internal";
          case 4:
            return "protected";
          case 5:
            return "protected internal";
          case 6:
            return "public";
        }
      }
      /** Gets the name of this method. */
      get name() {
        return Il2Cpp2.exports.methodGetName(this).readUtf8String();
      }
      /** @internal */
      get nativeFunction() {
        return new NativeFunction(this.virtualAddress, this.returnType.fridaAlias, this.fridaSignature);
      }
      /** @internal */
      get nativeSignatureHasInstanceSlot() {
        return !this.isStatic || staticMethodsRequireInstanceParam();
      }
      /** Gets the encompassing object of the current method. */
      get object() {
        return new Il2Cpp2.Object(Il2Cpp2.exports.methodGetObject(this, NULL));
      }
      /** Gets the amount of parameters of this method. */
      get parameterCount() {
        return Il2Cpp2.exports.methodGetParameterCount(this);
      }
      /** Gets the parameters of this method. */
      get parameters() {
        return globalThis.Array.from(globalThis.Array(this.parameterCount), (_, i) => {
          const parameterName = Il2Cpp2.exports.methodGetParameterName(this, i).readUtf8String();
          const parameterType = Il2Cpp2.exports.methodGetParameterType(this, i);
          return new Il2Cpp2.Parameter(parameterName, i, new Il2Cpp2.Type(parameterType));
        });
      }
      /** Gets the relative virtual address (RVA) of this method. */
      get relativeVirtualAddress() {
        return this.virtualAddress.sub(Il2Cpp2.module.base);
      }
      /** Gets the return type of this method. */
      get returnType() {
        return new Il2Cpp2.Type(Il2Cpp2.exports.methodGetReturnType(this));
      }
      /** Gets the virtual address (VA) of this method. */
      get virtualAddress() {
        const offset = virtualAddressOffset();
        getter(Il2Cpp2.Method.prototype, "virtualAddress", function() {
          return this.handle.add(offset).readPointer();
        }, lazy);
        Il2Cpp2.corlib.class("System.Reflection.Module").method(".cctor").invoke();
        return this.virtualAddress;
      }
      /** Replaces the body of this method. */
      set implementation(block) {
        try {
          Interceptor.replace(this.virtualAddress, this.wrap(block));
        } catch (e) {
          switch (e.message) {
            case "access violation accessing 0x0":
              raise(`couldn't set implementation for method ${this.name} as it has a NULL virtual address`);
            case /unable to intercept function at \w+; please file a bug/.exec(e.message)?.input:
              warn(`couldn't set implementation for method ${this.name} as it may be a thunk`);
              break;
            case "already replaced this function":
              warn(`couldn't set implementation for method ${this.name} as it has already been replaced by a thunk`);
              break;
            default:
              throw e;
          }
        }
      }
      /** Creates a generic instance of the current generic method. */
      inflate(...classes) {
        if (!this.isGeneric || this.generics.length != classes.length) {
          for (const method of this.overloads()) {
            if (method.isGeneric && method.generics.length == classes.length) {
              return method.inflate(...classes);
            }
          }
          raise(`could not find inflatable signature of method ${this.name} with ${classes.length} generic parameter(s)`);
        }
        const types = classes.map((_) => _.type.object);
        const typeArray = Il2Cpp2.array(Il2Cpp2.corlib.class("System.Type"), types);
        const inflatedMethodObject = this.object.method("MakeGenericMethod", 1).invoke(typeArray);
        return new Il2Cpp2.Method(inflatedMethodObject.field("mhandle").value);
      }
      /** Invokes this method. */
      invoke(...parameters) {
        if (!this.isStatic) {
          raise(`cannot invoke non-static method ${this.name} as it must be invoked throught a Il2Cpp.Object, not a Il2Cpp.Class`);
        }
        return this.invokeRaw(NULL, ...parameters);
      }
      /** @internal */
      invokeRaw(instance, ...parameters) {
        const allocatedParameters = parameters.map(Il2Cpp2.toFridaValue);
        if (this.nativeSignatureHasInstanceSlot) {
          allocatedParameters.unshift(instance);
        }
        if (this.isInflated) {
          allocatedParameters.push(this.handle);
        }
        try {
          const returnValue = this.nativeFunction(...allocatedParameters);
          return Il2Cpp2.fromFridaValue(returnValue, this.returnType);
        } catch (e) {
          if (e == null) {
            raise("an unexpected native invocation exception occurred, this is due to parameter types mismatch");
          }
          switch (e.message) {
            case "bad argument count":
              raise(`couldn't invoke method ${this.name} as it needs ${this.parameterCount} parameter(s), not ${parameters.length}`);
            case "expected a pointer":
            case "expected number":
            case "expected array with fields":
              raise(`couldn't invoke method ${this.name} using incorrect parameter types`);
          }
          throw e;
        }
      }
      /** Gets the overloaded method with the given parameter types. */
      overload(...typeNamesOrClasses) {
        const method = this.tryOverload(...typeNamesOrClasses);
        return method ?? raise(`couldn't find overloaded method ${this.name}(${typeNamesOrClasses.map((_) => _ instanceof Il2Cpp2.Class ? _.type.name : _)})`);
      }
      /** @internal */
      *overloads() {
        for (const klass of this.class.hierarchy()) {
          for (const method of klass.methods) {
            if (this.name == method.name) {
              yield method;
            }
          }
        }
      }
      /** Gets the parameter with the given name. */
      parameter(name) {
        return this.tryParameter(name) ?? raise(`couldn't find parameter ${name} in method ${this.name}`);
      }
      /** Restore the original method implementation. */
      revert() {
        Interceptor.revert(this.virtualAddress);
        Interceptor.flush();
      }
      /** Gets the overloaded method with the given parameter types. */
      tryOverload(...typeNamesOrClasses) {
        const minScore = typeNamesOrClasses.length * 1;
        const maxScore = typeNamesOrClasses.length * 2;
        let candidate = void 0;
        loop: for (const method of this.overloads()) {
          if (method.parameterCount != typeNamesOrClasses.length)
            continue;
          let score = 0;
          let i = 0;
          for (const parameter of method.parameters) {
            const desiredTypeNameOrClass = typeNamesOrClasses[i];
            if (desiredTypeNameOrClass instanceof Il2Cpp2.Class) {
              if (parameter.type.is(desiredTypeNameOrClass.type)) {
                score += 2;
              } else if (parameter.type.class.isAssignableFrom(desiredTypeNameOrClass)) {
                score += 1;
              } else {
                continue loop;
              }
            } else if (parameter.type.name == desiredTypeNameOrClass) {
              score += 2;
            } else {
              continue loop;
            }
            i++;
          }
          if (score < minScore) {
            continue;
          } else if (score == maxScore) {
            return method;
          } else if (candidate == void 0 || score > candidate[0]) {
            candidate = [score, method];
          } else if (score == candidate[0]) {
            let i2 = 0;
            for (const parameter of candidate[1].parameters) {
              if (parameter.type.class.isAssignableFrom(method.parameters[i2].type.class)) {
                candidate = [score, method];
                continue loop;
              }
              i2++;
            }
          }
        }
        return candidate?.[1];
      }
      /** Gets the parameter with the given name. */
      tryParameter(name) {
        return this.parameters.find((_) => _.name == name);
      }
      /** */
      toString() {
        return `${this.isStatic ? `static ` : ``}${this.returnType.name} ${this.name}${this.generics.length > 0 ? `<${this.generics.map((_) => _.type.name).join(",")}>` : ""}(${this.parameters.join(`, `)});${this.virtualAddress.isNull() ? `` : ` // 0x${this.relativeVirtualAddress.toString(16).padStart(8, `0`)}`}`;
      }
      /**
       * @internal
       * Binds the current method to a {@link Il2Cpp.Object} or a
       * {@link Il2Cpp.ValueType} (also known as *instances*), so that it is
       * possible to invoke it - see {@link Il2Cpp.Method.invoke} for
       * details. \
       * Binding a static method is forbidden.
       */
      bind(instance) {
        if (this.isStatic) {
          raise(`cannot bind static method ${this.class.type.name}::${this.name} to an instance`);
        }
        return new Proxy(this, {
          get(target, property, receiver) {
            switch (property) {
              case "invoke":
                const handle = instance instanceof Il2Cpp2.ValueType ? target.class.isValueType ? instance.handle.sub(structMethodsRequireObjectInstances() ? Il2Cpp2.Object.headerSize : 0) : raise(`cannot invoke method ${target.class.type.name}::${target.name} against a value type, you must box it first`) : target.class.isValueType ? instance.handle.add(structMethodsRequireObjectInstances() ? 0 : Il2Cpp2.Object.headerSize) : instance.handle;
                return target.invokeRaw.bind(target, handle);
              case "overloads":
                return function* () {
                  for (const method of target[property]()) {
                    if (!method.isStatic) {
                      yield method;
                    }
                  }
                };
              case "inflate":
              case "overload":
              case "tryOverload":
                const member = Reflect.get(target, property).bind(receiver);
                return function(...args) {
                  return member(...args)?.bind(instance);
                };
            }
            return Reflect.get(target, property);
          }
        });
      }
      /** @internal */
      wrap(block) {
        const parameterStartIndex = +this.nativeSignatureHasInstanceSlot;
        return new NativeCallback((...args) => {
          const thisObject = this.isStatic ? this.class : this.class.isValueType ? new Il2Cpp2.ValueType(args[0].add(structMethodsRequireObjectInstances() ? Il2Cpp2.Object.headerSize : 0), this.class.type) : new Il2Cpp2.Object(args[0]);
          const parameters = this.parameters.map((_, i) => Il2Cpp2.fromFridaValue(args[i + parameterStartIndex], _.type));
          const result = block.call(thisObject, ...parameters);
          return Il2Cpp2.toFridaValue(result);
        }, this.returnType.fridaAlias, this.fridaSignature);
      }
      /**
       * Attempts to find a {@link Il2Cpp.Method} given its virtual address, that is, the native
       * function's first instruction address.
       *
       * Please note that different generic methods (or methods belonging to generic classes) may
       * share the same virtual address due to IL2CPP generic sharing: as a consequence, an
       * unexpected `Il2Cpp.Method` might be returned. However, such shared virtual addresses are
       * not actually invocable, so any address taken from runtime execution (e.g. from tracing)
       * is not affected.
       *
       * To resolve a method from any address within the native function body, use
       * {@link Il2Cpp.Method.fromAnyAddress}.
       * ```ts
       * const virtualAddress: NativePointer = ...;
       * Il2Cpp.Method.fromVirtualAddress(virtualAddress);
       * ```
       */
      static fromVirtualAddress(virtualAddress) {
        return this.tryFromVirtualAddress(virtualAddress) ?? raise(`couldn't find method at virtual address ${virtualAddress}`);
      }
      /**
       * Just like {@link Il2Cpp.Method.fromVirtualAddress}, but returns `undefined` if no method
       * is found.
       * ```ts
       * const virtualAddress: NativePointer = ...;
       * Il2Cpp.Method.tryFromVirtualAddress(virtualAddress);
       * ```
       */
      static tryFromVirtualAddress(virtualAddress) {
        if (virtualAddress.isNull()) {
          raise("method virtual address cannot be null");
        }
        const rangeProvider = function* () {
          yield* rangesHavingMethodDefinitionsCache.values();
          yield* Process.enumerateRanges("rw-").filter((_) => _.file == void 0);
        };
        for (const range of rangeProvider()) {
          let matches;
          try {
            matches = Memory.scanSync(range.base, range.size, virtualAddress.toMatchPattern());
          } catch (_) {
            continue;
          }
          for (const { address } of matches) {
            const method = new Il2Cpp2.Method(address.sub(virtualAddressOffset()));
            try {
              if (method.name == null) {
                continue;
              }
            } catch (_) {
              continue;
            }
            const currentRange = rangesHavingMethodDefinitionsCache.get(range.base.toInt32());
            if (currentRange == void 0 || currentRange.size != range.size) {
              rangesHavingMethodDefinitionsCache.set(range.base.toInt32(), range);
            }
            return method;
          }
        }
      }
      /**
       * Attempts to find a {@link Il2Cpp.Method} given its relative virtual address, that is,
       * the native function's first instruction offset from the IL2CPP module base.
       * ```ts
       * Il2Cpp.Method.fromRelativeVirtualAddress("0x004ac1e");
       * ```
       */
      static fromRelativeVirtualAddress(relativeVirtualAddress) {
        return this.tryFromRelativeVirtualAddress(relativeVirtualAddress) ?? raise(`couldn't find method with RVA 0x${relativeVirtualAddress.toString(16)}`);
      }
      /**
       * Just like {@link Il2Cpp.Method.fromRelativeVirtualAddress}, but returns `undefined`
       * if no method is found.
       * ```ts
       * Il2Cpp.Method.tryFromVirtualAddress("0x004ac1e");
       * ```
       */
      static tryFromRelativeVirtualAddress(relativeVirtualAddress) {
        return this.tryFromVirtualAddress(Il2Cpp2.module.base.add(ptr(relativeVirtualAddress)));
      }
      /**
       * Attempts to find the {@link Il2Cpp.Method} whose native function contains the given
       * address.
       * Unlike {@link Il2Cpp.Method.fromVirtualAddress}, this accepts any address within the
       * native function body, not only its first instruction address.
       *
       * This combines {@link Process.findFunctionRange} and
       * {@link Il2Cpp.Method.fromVirtualAddress}.
       * ```ts
       * const address: NativePointer = ...;
       * Il2Cpp.Method.fromAnyAddress(address);
       * ```
       */
      static fromAnyAddress(address) {
        return this.tryFromAnyAddress(address) ?? raise(`couldn't find method containing address ${address}`);
      }
      /**
       * Just like {@link Il2Cpp.Method.fromAnyAddress}, but returns `undefined` if no method
       * is found.
       * ```ts
       * const address: NativePointer = ...;
       * Il2Cpp.Method.tryFromAnyAddress(address);
       * ```
       */
      static tryFromAnyAddress(address) {
        const range = Process.findFunctionRange(address);
        return range == null ? void 0 : this.tryFromVirtualAddress(range.base);
      }
    }
    __decorate([
      lazy
    ], Method.prototype, "class", null);
    __decorate([
      lazy
    ], Method.prototype, "flags", null);
    __decorate([
      lazy
    ], Method.prototype, "implementationFlags", null);
    __decorate([
      lazy
    ], Method.prototype, "fridaSignature", null);
    __decorate([
      lazy
    ], Method.prototype, "generics", null);
    __decorate([
      lazy
    ], Method.prototype, "isExternal", null);
    __decorate([
      lazy
    ], Method.prototype, "isGeneric", null);
    __decorate([
      lazy
    ], Method.prototype, "isInflated", null);
    __decorate([
      lazy
    ], Method.prototype, "isStatic", null);
    __decorate([
      lazy
    ], Method.prototype, "isSynchronized", null);
    __decorate([
      lazy
    ], Method.prototype, "modifier", null);
    __decorate([
      lazy
    ], Method.prototype, "name", null);
    __decorate([
      lazy
    ], Method.prototype, "nativeFunction", null);
    __decorate([
      lazy
    ], Method.prototype, "object", null);
    __decorate([
      lazy
    ], Method.prototype, "parameterCount", null);
    __decorate([
      lazy
    ], Method.prototype, "parameters", null);
    __decorate([
      lazy
    ], Method.prototype, "relativeVirtualAddress", null);
    __decorate([
      lazy
    ], Method.prototype, "returnType", null);
    Il2Cpp2.Method = Method;
    let staticMethodsRequireInstanceParam = () => {
      const SystemObject = Il2Cpp2.corlib.class("System.Object");
      const Equals = new NativeFunction(SystemObject.method("Equals", 2).virtualAddress, "bool", ["pointer", "pointer"]);
      const sentinel = SystemObject.new();
      const equality = Equals(sentinel, sentinel);
      const result = !equality;
      return (staticMethodsRequireInstanceParam = () => result)();
    };
    let structMethodsRequireObjectInstances = () => {
      const object = Il2Cpp2.corlib.class("System.Int64").alloc();
      object.field("m_value").value = 3735928559;
      const result = object.method("Equals", 1).overload(object.class).invokeRaw(object, 3735928559);
      return (structMethodsRequireObjectInstances = () => result)();
    };
    let virtualAddressOffset = () => {
      const FilterTypeName = Il2Cpp2.corlib.class("System.Reflection.Module").initialize().field("FilterTypeName").value;
      const FilterTypeNameMethodPointer = FilterTypeName.field("method_ptr").value;
      const FilterTypeNameMethod = FilterTypeName.field("method").value;
      const offset = FilterTypeNameMethod.offsetOf((_) => _.readPointer().equals(FilterTypeNameMethodPointer)) ?? raise("couldn't find the virtual address offset in the native method struct");
      return (virtualAddressOffset = () => offset)();
    };
    const rangesHavingMethodDefinitionsCache = /* @__PURE__ */ new Map();
  })(Il2Cpp || (Il2Cpp = {}));
  var Il2Cpp;
  (function(Il2Cpp2) {
    class Object2 extends NativeStruct {
      /** Gets the Il2CppObject struct size, possibly equal to `Process.pointerSize * 2`. */
      static get headerSize() {
        return Il2Cpp2.corlib.class("System.Object").instanceSize;
      }
      /**
       * Returns the same object, but having its parent class as class.
       * It basically is the C# `base` keyword, so that parent members can be
       * accessed.
       *
       * **Example** \
       * Consider the following classes:
       * ```csharp
       * class Foo
       * {
       *     int foo()
       *     {
       *          return 1;
       *     }
       * }
       * class Bar : Foo
       * {
       *     new int foo()
       *     {
       *          return 2;
       *     }
       * }
       * ```
       * then:
       * ```ts
       * const Bar: Il2Cpp.Class = ...;
       * const bar = Bar.new();
       *
       * console.log(bar.foo()); // 2
       * console.log(bar.base.foo()); // 1
       * ```
       */
      get base() {
        if (this.class.parent == null) {
          raise(`class ${this.class.type.name} has no parent`);
        }
        return new Proxy(this, {
          get(target, property, receiver) {
            if (property == "class") {
              return Reflect.get(target, property).parent;
            } else if (property == "base") {
              return Reflect.getOwnPropertyDescriptor(Il2Cpp2.Object.prototype, property).get.bind(receiver)();
            }
            return Reflect.get(target, property);
          }
        });
      }
      /** Gets the class of this object. */
      get class() {
        return new Il2Cpp2.Class(Il2Cpp2.exports.objectGetClass(this));
      }
      /** Returns a monitor for this object. */
      get monitor() {
        return new Il2Cpp2.Object.Monitor(this);
      }
      /** Gets the size of the current object. */
      get size() {
        return Il2Cpp2.exports.objectGetSize(this);
      }
      /** Gets the non-static field with the given name of the current class hierarchy. */
      field(name) {
        return this.tryField(name) ?? raise(`couldn't find non-static field ${name} in hierarchy of class ${this.class.type.name}`);
      }
      /** Gets the non-static method with the given name (and optionally parameter count) of the current class hierarchy. */
      method(name, parameterCount = -1) {
        return this.tryMethod(name, parameterCount) ?? raise(`couldn't find non-static method ${name} in hierarchy of class ${this.class.type.name}`);
      }
      /** Creates a reference to this object. */
      ref(pin) {
        return new Il2Cpp2.GCHandle(Il2Cpp2.exports.gcHandleNew(this, +pin));
      }
      /** Gets the correct virtual method from the given virtual method. */
      virtualMethod(method) {
        return new Il2Cpp2.Method(Il2Cpp2.exports.objectGetVirtualMethod(this, method)).bind(this);
      }
      /** Gets the non-static field with the given name of the current class hierarchy, if it exists. */
      tryField(name) {
        const field = this.class.tryField(name);
        if (field?.isStatic) {
          for (const klass of this.class.hierarchy({ includeCurrent: false })) {
            for (const field2 of klass.fields) {
              if (field2.name == name && !field2.isStatic) {
                return field2.bind(this);
              }
            }
          }
          return void 0;
        }
        return field?.bind(this);
      }
      /** Gets the non-static method with the given name (and optionally parameter count) of the current class hierarchy, if it exists. */
      tryMethod(name, parameterCount = -1) {
        const method = this.class.tryMethod(name, parameterCount);
        if (method?.isStatic) {
          for (const klass of this.class.hierarchy()) {
            for (const method2 of klass.methods) {
              if (method2.name == name && !method2.isStatic && (parameterCount < 0 || method2.parameterCount == parameterCount)) {
                return method2.bind(this);
              }
            }
          }
          return void 0;
        }
        return method?.bind(this);
      }
      /** */
      toString() {
        return this.isNull() ? "null" : this.method("ToString", 0).invoke().content ?? "null";
      }
      /** Unboxes the value type (either a primitive, a struct or an enum) out of this object. */
      unbox() {
        return this.class.isValueType ? new Il2Cpp2.ValueType(Il2Cpp2.exports.objectUnbox(this), this.class.type) : raise(`couldn't unbox instances of ${this.class.type.name} as they are not value types`);
      }
      /** Creates a weak reference to this object. */
      weakRef(trackResurrection) {
        return new Il2Cpp2.GCHandle(Il2Cpp2.exports.gcHandleNewWeakRef(this, +trackResurrection));
      }
    }
    __decorate([
      lazy
    ], Object2.prototype, "class", null);
    __decorate([
      lazy
    ], Object2.prototype, "size", null);
    __decorate([
      lazy
    ], Object2, "headerSize", null);
    Il2Cpp2.Object = Object2;
    (function(Object3) {
      class Monitor {
        handle;
        /** @internal */
        constructor(handle) {
          this.handle = handle;
        }
        /** Acquires an exclusive lock on the current object. */
        enter() {
          return Il2Cpp2.exports.monitorEnter(this.handle);
        }
        /** Release an exclusive lock on the current object. */
        exit() {
          return Il2Cpp2.exports.monitorExit(this.handle);
        }
        /** Notifies a thread in the waiting queue of a change in the locked object's state. */
        pulse() {
          return Il2Cpp2.exports.monitorPulse(this.handle);
        }
        /** Notifies all waiting threads of a change in the object's state. */
        pulseAll() {
          return Il2Cpp2.exports.monitorPulseAll(this.handle);
        }
        /** Attempts to acquire an exclusive lock on the current object. */
        tryEnter(timeout) {
          return !!Il2Cpp2.exports.monitorTryEnter(this.handle, timeout);
        }
        /** Releases the lock on an object and attempts to block the current thread until it reacquires the lock. */
        tryWait(timeout) {
          return !!Il2Cpp2.exports.monitorTryWait(this.handle, timeout);
        }
        /** Releases the lock on an object and blocks the current thread until it reacquires the lock. */
        wait() {
          return Il2Cpp2.exports.monitorWait(this.handle);
        }
      }
      Object3.Monitor = Monitor;
    })(Object2 = Il2Cpp2.Object || (Il2Cpp2.Object = {}));
  })(Il2Cpp || (Il2Cpp = {}));
  var Il2Cpp;
  (function(Il2Cpp2) {
    class Parameter {
      /** Name of this parameter. */
      name;
      /** Position of this parameter. */
      position;
      /** Type of this parameter. */
      type;
      constructor(name, position, type) {
        this.name = name;
        this.position = position;
        this.type = type;
      }
      /** */
      toString() {
        return `${this.type.name} ${this.name}`;
      }
    }
    Il2Cpp2.Parameter = Parameter;
  })(Il2Cpp || (Il2Cpp = {}));
  var Il2Cpp;
  (function(Il2Cpp2) {
    class Pointer extends NativeStruct {
      type;
      constructor(handle, type) {
        super(handle);
        this.type = type;
      }
      /** Gets the element at the given index. */
      get(index) {
        return Il2Cpp2.read(this.handle.add(index * this.type.class.arrayElementSize), this.type);
      }
      /** Reads the given amount of elements starting at the given offset. */
      read(length, offset = 0) {
        const values = new globalThis.Array(length);
        for (let i = 0; i < length; i++) {
          values[i] = this.get(i + offset);
        }
        return values;
      }
      /** Sets the given element at the given index */
      set(index, value) {
        Il2Cpp2.write(this.handle.add(index * this.type.class.arrayElementSize), value, this.type);
      }
      /** */
      toString() {
        return this.handle.toString();
      }
      /** Writes the given elements starting at the given index. */
      write(values, offset = 0) {
        for (let i = 0; i < values.length; i++) {
          this.set(i + offset, values[i]);
        }
      }
    }
    Il2Cpp2.Pointer = Pointer;
  })(Il2Cpp || (Il2Cpp = {}));
  var Il2Cpp;
  (function(Il2Cpp2) {
    class Reference extends NativeStruct {
      type;
      constructor(handle, type) {
        super(handle);
        this.type = type;
      }
      /** Gets the element referenced by the current reference. */
      get value() {
        return Il2Cpp2.read(this.handle, this.type);
      }
      /** Sets the element referenced by the current reference. */
      set value(value) {
        Il2Cpp2.write(this.handle, value, this.type);
      }
      /** */
      toString() {
        return this.isNull() ? "null" : `->${this.value}`;
      }
    }
    Il2Cpp2.Reference = Reference;
    function reference(value, type) {
      const handle = Memory.alloc(Process.pointerSize);
      switch (typeof value) {
        case "boolean":
          return new Il2Cpp2.Reference(handle.writeS8(+value), Il2Cpp2.corlib.class("System.Boolean").type);
        case "number":
          switch (type?.enumValue) {
            case Il2Cpp2.Type.Enum.UBYTE:
              return new Il2Cpp2.Reference(handle.writeU8(value), type);
            case Il2Cpp2.Type.Enum.BYTE:
              return new Il2Cpp2.Reference(handle.writeS8(value), type);
            case Il2Cpp2.Type.Enum.CHAR:
            case Il2Cpp2.Type.Enum.USHORT:
              return new Il2Cpp2.Reference(handle.writeU16(value), type);
            case Il2Cpp2.Type.Enum.SHORT:
              return new Il2Cpp2.Reference(handle.writeS16(value), type);
            case Il2Cpp2.Type.Enum.UINT:
              return new Il2Cpp2.Reference(handle.writeU32(value), type);
            case Il2Cpp2.Type.Enum.INT:
              return new Il2Cpp2.Reference(handle.writeS32(value), type);
            case Il2Cpp2.Type.Enum.ULONG:
              return new Il2Cpp2.Reference(handle.writeU64(value), type);
            case Il2Cpp2.Type.Enum.LONG:
              return new Il2Cpp2.Reference(handle.writeS64(value), type);
            case Il2Cpp2.Type.Enum.FLOAT:
              return new Il2Cpp2.Reference(handle.writeFloat(value), type);
            case Il2Cpp2.Type.Enum.DOUBLE:
              return new Il2Cpp2.Reference(handle.writeDouble(value), type);
          }
        case "object":
          if (value instanceof Il2Cpp2.ValueType || value instanceof Il2Cpp2.Pointer) {
            return new Il2Cpp2.Reference(value.handle, value.type);
          } else if (value instanceof Il2Cpp2.Object) {
            return new Il2Cpp2.Reference(handle.writePointer(value), value.class.type);
          } else if (value instanceof Il2Cpp2.String || value instanceof Il2Cpp2.Array) {
            return new Il2Cpp2.Reference(handle.writePointer(value), value.object.class.type);
          } else if (value instanceof NativePointer) {
            switch (type?.enumValue) {
              case Il2Cpp2.Type.Enum.NUINT:
              case Il2Cpp2.Type.Enum.NINT:
                return new Il2Cpp2.Reference(handle.writePointer(value), type);
            }
          } else if (value instanceof Int64) {
            return new Il2Cpp2.Reference(handle.writeS64(value), Il2Cpp2.corlib.class("System.Int64").type);
          } else if (value instanceof UInt64) {
            return new Il2Cpp2.Reference(handle.writeU64(value), Il2Cpp2.corlib.class("System.UInt64").type);
          }
        default:
          raise(`couldn't create a reference to ${value} using an unhandled type ${type?.name}`);
      }
    }
    Il2Cpp2.reference = reference;
  })(Il2Cpp || (Il2Cpp = {}));
  var Il2Cpp;
  (function(Il2Cpp2) {
    class String2 extends NativeStruct {
      /** Gets the content of this string. */
      get content() {
        return Il2Cpp2.exports.stringGetChars(this).readUtf16String(this.length);
      }
      /** @unsafe Sets the content of this string - it may write out of bounds! */
      set content(value) {
        const offset = Il2Cpp2.string("vfsfitvnm").handle.offsetOf((_) => _.readInt() == 9) ?? raise("couldn't find the length offset in the native string struct");
        globalThis.Object.defineProperty(Il2Cpp2.String.prototype, "content", {
          set(value2) {
            Il2Cpp2.exports.stringGetChars(this).writeUtf16String(value2 ?? "");
            this.handle.add(offset).writeS32(value2?.length ?? 0);
          }
        });
        this.content = value;
      }
      /** Gets the length of this string. */
      get length() {
        return Il2Cpp2.exports.stringGetLength(this);
      }
      /** Gets the encompassing object of the current string. */
      get object() {
        return new Il2Cpp2.Object(this);
      }
      /** */
      toString() {
        return this.isNull() ? "null" : `"${this.content}"`;
      }
    }
    Il2Cpp2.String = String2;
    function string(content) {
      return new Il2Cpp2.String(Il2Cpp2.exports.stringNew(Memory.allocUtf8String(content ?? "")));
    }
    Il2Cpp2.string = string;
  })(Il2Cpp || (Il2Cpp = {}));
  var Il2Cpp;
  (function(Il2Cpp2) {
    class Thread2 extends NativeStruct {
      /**
       * Gets the managed thread associated with the given native thread id (if any).
       *
       * This is an alternative to {@link Il2Cpp.attachedThreads}:
       * ```ts
       * async function findAllThreads() {
       *     const promises = Process.enumerateThreads().map(thread => Il2Cpp.Thread.fromId(thread.id));
       *     return (await Promise.all(promises)).filter(thread => thread != null);
       * }
       * ```
       */
      static fromId(threadId) {
        return Process.runOnThread(threadId, () => Il2Cpp2.currentThread);
      }
      /**
       * Gets the native (operative system) thread id of this thread, or a negative number if
       * it's not available.
       */
      get id() {
        let get = function() {
          return this.internal.field("thread_id").value.toNumber();
        };
        if (Process.platform != "windows") {
          const currentThreadId = Process.getCurrentThreadId();
          const currentPosixThread = ptr(get.apply(Il2Cpp2.currentThread));
          const offset = currentPosixThread.offsetOf((_) => _.readS32() == currentThreadId, 1024) ?? raise(`couldn't find the offset for determining the kernel id of a posix thread`);
          const getPosixThreadHandle = get;
          get = function() {
            const handle = ptr(getPosixThreadHandle.apply(this));
            if (handle.isNull()) {
              warn(`couldn't find thread id for ${this.handle}; returning a negative number, expect breakage`);
              return -1;
            }
            return handle.add(offset).readS32();
          };
        }
        getter(Il2Cpp2.Thread.prototype, "id", get, lazy);
        return this.id;
      }
      /**
       * Gets the internal managed thread (`System.Threading.InternalThread`) of this thread - actually a
       * [`MonoInternalThread`](https://github.com/mono/mono/blob/0f53e9e151d92944cacab3e24ac359410c606df6/mono/metadata/object-internals.h#L575).
       */
      get internal() {
        return this.object.tryField("internal_thread")?.value ?? // in older Unity versions, `System.Threading.Thread` already was a `MonoInternalThread`
        this.object;
      }
      /** Determines whether the current thread is the garbage collector finalizer one. */
      get isFinalizer() {
        return !Il2Cpp2.exports.threadIsVm(this);
      }
      /** Gets the managed id of the current thread. */
      get managedId() {
        return this.object.method("get_ManagedThreadId").invoke();
      }
      /** Gets the encompassing object of the current thread. */
      get object() {
        return new Il2Cpp2.Object(this);
      }
      /** @internal */
      get staticData() {
        return this.internal.field("static_data").value;
      }
      /** @internal */
      get synchronizationContext() {
        const get_ExecutionContext = this.object.tryMethod("GetMutableExecutionContext") ?? this.object.method("get_ExecutionContext");
        const executionContext = get_ExecutionContext.invoke();
        const synchronizationContext = executionContext.tryField("_syncContext")?.value ?? executionContext.tryMethod("get_SynchronizationContext")?.invoke() ?? this.tryLocalValue(Il2Cpp2.corlib.class("System.Threading.SynchronizationContext"));
        return synchronizationContext?.asNullable() ?? null;
      }
      /** Detaches the thread from the application domain. */
      detach() {
        return Il2Cpp2.exports.threadDetach(this);
      }
      /** Schedules a callback on the current thread. */
      schedule(block) {
        const Post = this.synchronizationContext?.tryMethod("Post");
        if (Post == null) {
          return Process.runOnThread(this.id, block);
        }
        return new Promise((resolve) => {
          const delegate = Il2Cpp2.delegate(Il2Cpp2.corlib.class("System.Threading.SendOrPostCallback"), () => {
            const result = block();
            setImmediate(() => resolve(result));
          });
          Script.bindWeak(globalThis, () => {
            delegate.field("method_ptr").value = delegate.field("invoke_impl").value = Il2Cpp2.exports.domainGet;
          });
          Post.invoke(delegate, NULL);
        });
      }
      /** @internal */
      tryLocalValue(klass) {
        for (let i = 0; i < 16; i++) {
          const base = this.staticData.add(i * Process.pointerSize).readPointer();
          if (!base.isNull()) {
            const object = new Il2Cpp2.Object(base.readPointer()).asNullable();
            if (object?.class?.isSubclassOf(klass, false)) {
              return object;
            }
          }
        }
      }
    }
    __decorate([
      lazy
    ], Thread2.prototype, "internal", null);
    __decorate([
      lazy
    ], Thread2.prototype, "isFinalizer", null);
    __decorate([
      lazy
    ], Thread2.prototype, "managedId", null);
    __decorate([
      lazy
    ], Thread2.prototype, "object", null);
    __decorate([
      lazy
    ], Thread2.prototype, "staticData", null);
    __decorate([
      lazy
    ], Thread2.prototype, "synchronizationContext", null);
    Il2Cpp2.Thread = Thread2;
    getter(Il2Cpp2, "attachedThreads", () => {
      if (Il2Cpp2.exports.threadGetAttachedThreads.isNull()) {
        const currentThread = Il2Cpp2.currentThread ?? raise("current thread is not attached to IL2CPP");
        const pattern = currentThread.handle.toMatchPattern();
        const rangeProvider = function* () {
          try {
            yield* Il2Cpp2.gc.heapSections;
          } catch (_) {
          }
          yield Process.getRangeByAddress(Il2Cpp2.corlib.assembly.object);
          yield Process.getRangeByAddress(Il2Cpp2.corlib.class("System.Threading.Thread").staticFieldsData);
          yield* Process.enumerateRanges("rw-").filter((_) => _.file == void 0);
        };
        for (const range of rangeProvider()) {
          let matches = [];
          try {
            matches = Memory.scanSync(range.base, range.size, pattern);
          } catch (_) {
          }
          if (matches.length == 1) {
            const threads = [];
            const iter = (index) => {
              const handle = matches[0].address.add(index * Process.pointerSize).readPointer();
              if (!handle.isNull() && Process.findRangeByAddress(handle) != null) {
                const thread = new Il2Cpp2.Thread(handle);
                if (thread.object.class.equals(currentThread.object.class)) {
                  return threads.push(thread);
                }
              }
            };
            for (let i = 0; iter(i); i--)
              ;
            threads.reverse();
            for (let i = 1; iter(i); i++)
              ;
            return threads;
          }
        }
        raise("couldn't collect attached threads");
      }
      return readNativeList(Il2Cpp2.exports.threadGetAttachedThreads).map((_) => new Il2Cpp2.Thread(_));
    });
    getter(Il2Cpp2, "currentThread", () => {
      return new Il2Cpp2.Thread(Il2Cpp2.exports.threadGetCurrent()).asNullable();
    });
    getter(Il2Cpp2, "mainThread", () => {
      return Il2Cpp2.attachedThreads[0];
    });
  })(Il2Cpp || (Il2Cpp = {}));
  var Il2Cpp;
  (function(Il2Cpp2) {
    let Type = class Type extends NativeStruct {
      /** */
      static get Enum() {
        const _ = (_2, block = (_3) => _3) => block(Il2Cpp2.corlib.class(_2)).type.enumValue;
        const initial = {
          VOID: _("System.Void"),
          BOOLEAN: _("System.Boolean"),
          CHAR: _("System.Char"),
          BYTE: _("System.SByte"),
          UBYTE: _("System.Byte"),
          SHORT: _("System.Int16"),
          USHORT: _("System.UInt16"),
          INT: _("System.Int32"),
          UINT: _("System.UInt32"),
          LONG: _("System.Int64"),
          ULONG: _("System.UInt64"),
          NINT: _("System.IntPtr"),
          NUINT: _("System.UIntPtr"),
          FLOAT: _("System.Single"),
          DOUBLE: _("System.Double"),
          POINTER: _("System.IntPtr", (_2) => _2.field("m_value")),
          VALUE_TYPE: _("System.Decimal"),
          OBJECT: _("System.Object"),
          STRING: _("System.String"),
          CLASS: _("System.Array"),
          ARRAY: _("System.Void", (_2) => _2.arrayClass),
          NARRAY: _("System.Void", (_2) => new Il2Cpp2.Class(Il2Cpp2.exports.classGetArrayClass(_2, 2))),
          GENERIC_INSTANCE: _("System.Int32", (_2) => _2.interfaces.find((_3) => _3.name.endsWith("`1")))
        };
        Reflect.defineProperty(this, "Enum", { value: initial });
        return addFlippedEntries({
          ...initial,
          VAR: _("System.Action`1", (_2) => _2.generics[0]),
          MVAR: _("System.Array", (_2) => _2.method("AsReadOnly", 1).generics[0])
        });
      }
      /** Gets the class of this type. */
      get class() {
        return new Il2Cpp2.Class(Il2Cpp2.exports.typeGetClass(this));
      }
      /** */
      get fridaAlias() {
        function getValueTypeFields(type) {
          const instanceFields = type.class.fields.filter((_) => !_.isStatic);
          return instanceFields.length == 0 ? ["char"] : instanceFields.map((_) => _.type.fridaAlias);
        }
        if (this.isByReference) {
          return "pointer";
        }
        switch (this.enumValue) {
          case Il2Cpp2.Type.Enum.VOID:
            return "void";
          case Il2Cpp2.Type.Enum.BOOLEAN:
            return "bool";
          case Il2Cpp2.Type.Enum.CHAR:
            return "uchar";
          case Il2Cpp2.Type.Enum.BYTE:
            return "int8";
          case Il2Cpp2.Type.Enum.UBYTE:
            return "uint8";
          case Il2Cpp2.Type.Enum.SHORT:
            return "int16";
          case Il2Cpp2.Type.Enum.USHORT:
            return "uint16";
          case Il2Cpp2.Type.Enum.INT:
            return "int32";
          case Il2Cpp2.Type.Enum.UINT:
            return "uint32";
          case Il2Cpp2.Type.Enum.LONG:
            return "int64";
          case Il2Cpp2.Type.Enum.ULONG:
            return "uint64";
          case Il2Cpp2.Type.Enum.FLOAT:
            return "float";
          case Il2Cpp2.Type.Enum.DOUBLE:
            return "double";
          case Il2Cpp2.Type.Enum.NINT:
          case Il2Cpp2.Type.Enum.NUINT:
          case Il2Cpp2.Type.Enum.POINTER:
          case Il2Cpp2.Type.Enum.STRING:
          case Il2Cpp2.Type.Enum.ARRAY:
          case Il2Cpp2.Type.Enum.NARRAY:
            return "pointer";
          case Il2Cpp2.Type.Enum.VALUE_TYPE:
            return this.class.isEnum ? this.class.baseType.fridaAlias : getValueTypeFields(this);
          case Il2Cpp2.Type.Enum.CLASS:
          case Il2Cpp2.Type.Enum.OBJECT:
          case Il2Cpp2.Type.Enum.GENERIC_INSTANCE:
            return this.class.isStruct ? getValueTypeFields(this) : this.class.isEnum ? this.class.baseType.fridaAlias : "pointer";
          default:
            return "pointer";
        }
      }
      /** Determines whether this type is passed by reference. */
      get isByReference() {
        return this.name.endsWith("&");
      }
      /** Determines whether this type is primitive. */
      get isPrimitive() {
        switch (this.enumValue) {
          case Il2Cpp2.Type.Enum.BOOLEAN:
          case Il2Cpp2.Type.Enum.CHAR:
          case Il2Cpp2.Type.Enum.BYTE:
          case Il2Cpp2.Type.Enum.UBYTE:
          case Il2Cpp2.Type.Enum.SHORT:
          case Il2Cpp2.Type.Enum.USHORT:
          case Il2Cpp2.Type.Enum.INT:
          case Il2Cpp2.Type.Enum.UINT:
          case Il2Cpp2.Type.Enum.LONG:
          case Il2Cpp2.Type.Enum.ULONG:
          case Il2Cpp2.Type.Enum.FLOAT:
          case Il2Cpp2.Type.Enum.DOUBLE:
          case Il2Cpp2.Type.Enum.NINT:
          case Il2Cpp2.Type.Enum.NUINT:
            return true;
          default:
            return false;
        }
      }
      /** Gets the name of this type. */
      get name() {
        const handle = Il2Cpp2.exports.typeGetName(this);
        try {
          return handle.readUtf8String();
        } finally {
          Il2Cpp2.free(handle);
        }
      }
      /** Gets the encompassing object of the current type. */
      get object() {
        return new Il2Cpp2.Object(Il2Cpp2.exports.typeGetObject(this));
      }
      /** Gets the {@link Il2Cpp.Type.Enum} value of the current type. */
      get enumValue() {
        return Il2Cpp2.exports.typeGetTypeEnum(this);
      }
      is(other) {
        if (Il2Cpp2.exports.typeEquals.isNull()) {
          return this.object.method("Equals").invoke(other.object);
        }
        return !!Il2Cpp2.exports.typeEquals(this, other);
      }
      /** */
      toString() {
        return this.name;
      }
    };
    __decorate([
      lazy
    ], Type.prototype, "class", null);
    __decorate([
      lazy
    ], Type.prototype, "fridaAlias", null);
    __decorate([
      lazy
    ], Type.prototype, "isByReference", null);
    __decorate([
      lazy
    ], Type.prototype, "isPrimitive", null);
    __decorate([
      lazy
    ], Type.prototype, "name", null);
    __decorate([
      lazy
    ], Type.prototype, "object", null);
    __decorate([
      lazy
    ], Type.prototype, "enumValue", null);
    __decorate([
      lazy
    ], Type, "Enum", null);
    Type = __decorate([
      recycle
    ], Type);
    Il2Cpp2.Type = Type;
  })(Il2Cpp || (Il2Cpp = {}));
  var Il2Cpp;
  (function(Il2Cpp2) {
    class ValueType extends NativeStruct {
      type;
      constructor(handle, type) {
        super(handle);
        this.type = type;
      }
      /** Boxes the current value type in a object. */
      box() {
        return new Il2Cpp2.Object(Il2Cpp2.exports.valueTypeBox(this.type.class, this));
      }
      /** Gets the non-static field with the given name of the current class hierarchy. */
      field(name) {
        return this.tryField(name) ?? raise(`couldn't find non-static field ${name} in hierarchy of class ${this.type.name}`);
      }
      /** Gets the non-static method with the given name (and optionally parameter count) of the current class hierarchy. */
      method(name, parameterCount = -1) {
        return this.tryMethod(name, parameterCount) ?? raise(`couldn't find non-static method ${name} in hierarchy of class ${this.type.name}`);
      }
      /** Gets the non-static field with the given name of the current class hierarchy, if it exists. */
      tryField(name) {
        const field = this.type.class.tryField(name);
        if (field?.isStatic) {
          for (const klass of this.type.class.hierarchy()) {
            for (const field2 of klass.fields) {
              if (field2.name == name && !field2.isStatic) {
                return field2.bind(this);
              }
            }
          }
          return void 0;
        }
        return field?.bind(this);
      }
      /** Gets the non-static method with the given name (and optionally parameter count) of the current class hierarchy, if it exists. */
      tryMethod(name, parameterCount = -1) {
        const method = this.type.class.tryMethod(name, parameterCount);
        if (method?.isStatic) {
          for (const klass of this.type.class.hierarchy()) {
            for (const method2 of klass.methods) {
              if (method2.name == name && !method2.isStatic && (parameterCount < 0 || method2.parameterCount == parameterCount)) {
                return method2.bind(this);
              }
            }
          }
          return void 0;
        }
        return method?.bind(this);
      }
      /** */
      toString() {
        const ToString = this.method("ToString", 0);
        return this.isNull() ? "null" : (
          // If ToString is defined within a value type class, we can
          // avoid a boxing operation.
          ToString.class.isValueType ? ToString.invoke().content ?? "null" : this.box().toString() ?? "null"
        );
      }
    }
    Il2Cpp2.ValueType = ValueType;
  })(Il2Cpp || (Il2Cpp = {}));
  globalThis.Il2Cpp = Il2Cpp;

  // libs/frida-java-bridge.js
  var Ei = Object.defineProperty;
  var vi = (t8, e) => {
    for (var n in e) Ei(t8, n, { get: e[n], enumerable: true });
  };
  var Te = [];
  var we = [];
  var Zt = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  for (let t8 = 0, e = Zt.length; t8 < e; ++t8) Te[t8] = Zt[t8], we[Zt.charCodeAt(t8)] = t8;
  we[45] = 62;
  we[95] = 63;
  function Si(t8) {
    let e = t8.length;
    if (e % 4 > 0) throw new Error("Invalid string. Length must be a multiple of 4");
    let n = t8.indexOf("=");
    n === -1 && (n = e);
    let r = n === e ? 0 : 4 - n % 4;
    return [n, r];
  }
  function wi(t8, e, n) {
    return (e + n) * 3 / 4 - n;
  }
  function kr(t8) {
    let e = Si(t8), n = e[0], r = e[1], o = new Uint8Array(wi(t8, n, r)), i = 0, s = r > 0 ? n - 4 : n, l;
    for (l = 0; l < s; l += 4) {
      let a = we[t8.charCodeAt(l)] << 18 | we[t8.charCodeAt(l + 1)] << 12 | we[t8.charCodeAt(l + 2)] << 6 | we[t8.charCodeAt(l + 3)];
      o[i++] = a >> 16 & 255, o[i++] = a >> 8 & 255, o[i++] = a & 255;
    }
    if (r === 2) {
      let a = we[t8.charCodeAt(l)] << 2 | we[t8.charCodeAt(l + 1)] >> 4;
      o[i++] = a & 255;
    }
    if (r === 1) {
      let a = we[t8.charCodeAt(l)] << 10 | we[t8.charCodeAt(l + 1)] << 4 | we[t8.charCodeAt(l + 2)] >> 2;
      o[i++] = a >> 8 & 255, o[i++] = a & 255;
    }
    return o;
  }
  function Ii(t8) {
    return Te[t8 >> 18 & 63] + Te[t8 >> 12 & 63] + Te[t8 >> 6 & 63] + Te[t8 & 63];
  }
  function Ci(t8, e, n) {
    let r = [];
    for (let o = e; o < n; o += 3) {
      let i = (t8[o] << 16 & 16711680) + (t8[o + 1] << 8 & 65280) + (t8[o + 2] & 255);
      r.push(Ii(i));
    }
    return r.join("");
  }
  function qt(t8) {
    let e = t8.length, n = e % 3, r = [], o = 16383;
    for (let i = 0, s = e - n; i < s; i += o) r.push(Ci(t8, i, i + o > s ? s : i + o));
    if (n === 1) {
      let i = t8[e - 1];
      r.push(Te[i >> 2] + Te[i << 4 & 63] + "==");
    } else if (n === 2) {
      let i = (t8[e - 2] << 8) + t8[e - 1];
      r.push(Te[i >> 10] + Te[i >> 4 & 63] + Te[i << 2 & 63] + "=");
    }
    return r.join("");
  }
  function ot(t8, e, n, r, o) {
    let i, s, l = o * 8 - r - 1, a = (1 << l) - 1, c = a >> 1, d = -7, p = n ? o - 1 : 0, f = n ? -1 : 1, u = t8[e + p];
    for (p += f, i = u & (1 << -d) - 1, u >>= -d, d += l; d > 0; ) i = i * 256 + t8[e + p], p += f, d -= 8;
    for (s = i & (1 << -d) - 1, i >>= -d, d += r; d > 0; ) s = s * 256 + t8[e + p], p += f, d -= 8;
    if (i === 0) i = 1 - c;
    else {
      if (i === a) return s ? NaN : (u ? -1 : 1) * (1 / 0);
      s = s + Math.pow(2, r), i = i - c;
    }
    return (u ? -1 : 1) * s * Math.pow(2, i - r);
  }
  function Wt(t8, e, n, r, o, i) {
    let s, l, a, c = i * 8 - o - 1, d = (1 << c) - 1, p = d >> 1, f = o === 23 ? Math.pow(2, -24) - Math.pow(2, -77) : 0, u = r ? 0 : i - 1, _ = r ? 1 : -1, h = e < 0 || e === 0 && 1 / e < 0 ? 1 : 0;
    for (e = Math.abs(e), isNaN(e) || e === 1 / 0 ? (l = isNaN(e) ? 1 : 0, s = d) : (s = Math.floor(Math.log(e) / Math.LN2), e * (a = Math.pow(2, -s)) < 1 && (s--, a *= 2), s + p >= 1 ? e += f / a : e += f * Math.pow(2, 1 - p), e * a >= 2 && (s++, a /= 2), s + p >= d ? (l = 0, s = d) : s + p >= 1 ? (l = (e * a - 1) * Math.pow(2, o), s = s + p) : (l = e * Math.pow(2, p - 1) * Math.pow(2, o), s = 0)); o >= 8; ) t8[n + u] = l & 255, u += _, l /= 256, o -= 8;
    for (s = s << o | l, c += o; c > 0; ) t8[n + u] = s & 255, u += _, s /= 256, c -= 8;
    t8[n + u - _] |= h * 128;
  }
  var Li = { INSPECT_MAX_BYTES: 50 };
  var Kt = 2147483647;
  m.TYPED_ARRAY_SUPPORT = true;
  Object.defineProperty(m.prototype, "parent", { enumerable: true, get: function() {
    if (m.isBuffer(this)) return this.buffer;
  } });
  Object.defineProperty(m.prototype, "offset", { enumerable: true, get: function() {
    if (m.isBuffer(this)) return this.byteOffset;
  } });
  function ke(t8) {
    if (t8 > Kt) throw new RangeError('The value "' + t8 + '" is invalid for option "size"');
    let e = new Uint8Array(t8);
    return Object.setPrototypeOf(e, m.prototype), e;
  }
  function m(t8, e, n) {
    if (typeof t8 == "number") {
      if (typeof e == "string") throw new TypeError('The "string" argument must be of type string. Received type number');
      return en(t8);
    }
    return Rr(t8, e, n);
  }
  m.poolSize = 8192;
  function Rr(t8, e, n) {
    if (typeof t8 == "string") return Ni(t8, e);
    if (ArrayBuffer.isView(t8)) return ki(t8);
    if (t8 == null) throw new TypeError("The first argument must be one of type string, Buffer, ArrayBuffer, Array, or Array-like Object. Received type " + typeof t8);
    if (t8 instanceof ArrayBuffer || t8 && t8.buffer instanceof ArrayBuffer || t8 instanceof SharedArrayBuffer || t8 && t8.buffer instanceof SharedArrayBuffer) return Yt(t8, e, n);
    if (typeof t8 == "number") throw new TypeError('The "value" argument must not be of type number. Received type number');
    let r = t8.valueOf && t8.valueOf();
    if (r != null && r !== t8) return m.from(r, e, n);
    let o = Mi(t8);
    if (o) return o;
    if (typeof Symbol < "u" && Symbol.toPrimitive != null && typeof t8[Symbol.toPrimitive] == "function") return m.from(t8[Symbol.toPrimitive]("string"), e, n);
    throw new TypeError("The first argument must be one of type string, Buffer, ArrayBuffer, Array, or Array-like Object. Received type " + typeof t8);
  }
  m.from = function(t8, e, n) {
    return Rr(t8, e, n);
  };
  Object.setPrototypeOf(m.prototype, Uint8Array.prototype);
  Object.setPrototypeOf(m, Uint8Array);
  function Pr(t8) {
    if (typeof t8 != "number") throw new TypeError('"size" argument must be of type number');
    if (t8 < 0) throw new RangeError('The value "' + t8 + '" is invalid for option "size"');
  }
  function xi(t8, e, n) {
    return Pr(t8), t8 <= 0 ? ke(t8) : e !== void 0 ? typeof n == "string" ? ke(t8).fill(e, n) : ke(t8).fill(e) : ke(t8);
  }
  m.alloc = function(t8, e, n) {
    return xi(t8, e, n);
  };
  function en(t8) {
    return Pr(t8), ke(t8 < 0 ? 0 : tn(t8) | 0);
  }
  m.allocUnsafe = function(t8) {
    return en(t8);
  };
  m.allocUnsafeSlow = function(t8) {
    return en(t8);
  };
  function Ni(t8, e) {
    if ((typeof e != "string" || e === "") && (e = "utf8"), !m.isEncoding(e)) throw new TypeError("Unknown encoding: " + e);
    let n = Fr(t8, e) | 0, r = ke(n), o = r.write(t8, e);
    return o !== n && (r = r.slice(0, o)), r;
  }
  function Qt(t8) {
    let e = t8.length < 0 ? 0 : tn(t8.length) | 0, n = ke(e);
    for (let r = 0; r < e; r += 1) n[r] = t8[r] & 255;
    return n;
  }
  function ki(t8) {
    if (t8 instanceof Uint8Array) {
      let e = new Uint8Array(t8);
      return Yt(e.buffer, e.byteOffset, e.byteLength);
    }
    return Qt(t8);
  }
  function Yt(t8, e, n) {
    if (e < 0 || t8.byteLength < e) throw new RangeError('"offset" is outside of buffer bounds');
    if (t8.byteLength < e + (n || 0)) throw new RangeError('"length" is outside of buffer bounds');
    let r;
    return e === void 0 && n === void 0 ? r = new Uint8Array(t8) : n === void 0 ? r = new Uint8Array(t8, e) : r = new Uint8Array(t8, e, n), Object.setPrototypeOf(r, m.prototype), r;
  }
  function Mi(t8) {
    if (m.isBuffer(t8)) {
      let e = tn(t8.length) | 0, n = ke(e);
      return n.length === 0 || t8.copy(n, 0, 0, e), n;
    }
    if (t8.length !== void 0) return typeof t8.length != "number" || Number.isNaN(t8.length) ? ke(0) : Qt(t8);
    if (t8.type === "Buffer" && Array.isArray(t8.data)) return Qt(t8.data);
  }
  function tn(t8) {
    if (t8 >= Kt) throw new RangeError("Attempt to allocate Buffer larger than maximum size: 0x" + Kt.toString(16) + " bytes");
    return t8 | 0;
  }
  m.isBuffer = function(e) {
    return e != null && e._isBuffer === true && e !== m.prototype;
  };
  m.compare = function(e, n) {
    if (e instanceof Uint8Array && (e = m.from(e, e.offset, e.byteLength)), n instanceof Uint8Array && (n = m.from(n, n.offset, n.byteLength)), !m.isBuffer(e) || !m.isBuffer(n)) throw new TypeError('The "buf1", "buf2" arguments must be one of type Buffer or Uint8Array');
    if (e === n) return 0;
    let r = e.length, o = n.length;
    for (let i = 0, s = Math.min(r, o); i < s; ++i) if (e[i] !== n[i]) {
      r = e[i], o = n[i];
      break;
    }
    return r < o ? -1 : o < r ? 1 : 0;
  };
  m.isEncoding = function(e) {
    switch (String(e).toLowerCase()) {
      case "hex":
      case "utf8":
      case "utf-8":
      case "ascii":
      case "latin1":
      case "binary":
      case "base64":
      case "ucs2":
      case "ucs-2":
      case "utf16le":
      case "utf-16le":
        return true;
      default:
        return false;
    }
  };
  m.concat = function(e, n) {
    if (!Array.isArray(e)) throw new TypeError('"list" argument must be an Array of Buffers');
    if (e.length === 0) return m.alloc(0);
    let r;
    if (n === void 0) for (n = 0, r = 0; r < e.length; ++r) n += e[r].length;
    let o = m.allocUnsafe(n), i = 0;
    for (r = 0; r < e.length; ++r) {
      let s = e[r];
      if (s instanceof Uint8Array) i + s.length > o.length ? (m.isBuffer(s) || (s = m.from(s.buffer, s.byteOffset, s.byteLength)), s.copy(o, i)) : Uint8Array.prototype.set.call(o, s, i);
      else if (m.isBuffer(s)) s.copy(o, i);
      else throw new TypeError('"list" argument must be an Array of Buffers');
      i += s.length;
    }
    return o;
  };
  function Fr(t8, e) {
    if (m.isBuffer(t8)) return t8.length;
    if (ArrayBuffer.isView(t8) || t8 instanceof ArrayBuffer) return t8.byteLength;
    if (typeof t8 != "string") throw new TypeError('The "string" argument must be one of type string, Buffer, or ArrayBuffer. Received type ' + typeof t8);
    let n = t8.length, r = arguments.length > 2 && arguments[2] === true;
    if (!r && n === 0) return 0;
    let o = false;
    for (; ; ) switch (e) {
      case "ascii":
      case "latin1":
      case "binary":
        return n;
      case "utf8":
      case "utf-8":
        return Xt(t8).length;
      case "ucs2":
      case "ucs-2":
      case "utf16le":
      case "utf-16le":
        return n * 2;
      case "hex":
        return n >>> 1;
      case "base64":
        return Hr(t8).length;
      default:
        if (o) return r ? -1 : Xt(t8).length;
        e = ("" + e).toLowerCase(), o = true;
    }
  }
  m.byteLength = Fr;
  function ji(t8, e, n) {
    let r = false;
    if ((e === void 0 || e < 0) && (e = 0), e > this.length || ((n === void 0 || n > this.length) && (n = this.length), n <= 0) || (n >>>= 0, e >>>= 0, n <= e)) return "";
    for (t8 || (t8 = "utf8"); ; ) switch (t8) {
      case "hex":
        return Ji(this, e, n);
      case "utf8":
      case "utf-8":
        return Ur(this, e, n);
      case "ascii":
        return Bi(this, e, n);
      case "latin1":
      case "binary":
        return Vi(this, e, n);
      case "base64":
        return Ui(this, e, n);
      case "ucs2":
      case "ucs-2":
      case "utf16le":
      case "utf-16le":
        return Gi(this, e, n);
      default:
        if (r) throw new TypeError("Unknown encoding: " + t8);
        t8 = (t8 + "").toLowerCase(), r = true;
    }
  }
  m.prototype._isBuffer = true;
  function Ue(t8, e, n) {
    let r = t8[e];
    t8[e] = t8[n], t8[n] = r;
  }
  m.prototype.swap16 = function() {
    let e = this.length;
    if (e % 2 !== 0) throw new RangeError("Buffer size must be a multiple of 16-bits");
    for (let n = 0; n < e; n += 2) Ue(this, n, n + 1);
    return this;
  };
  m.prototype.swap32 = function() {
    let e = this.length;
    if (e % 4 !== 0) throw new RangeError("Buffer size must be a multiple of 32-bits");
    for (let n = 0; n < e; n += 4) Ue(this, n, n + 3), Ue(this, n + 1, n + 2);
    return this;
  };
  m.prototype.swap64 = function() {
    let e = this.length;
    if (e % 8 !== 0) throw new RangeError("Buffer size must be a multiple of 64-bits");
    for (let n = 0; n < e; n += 8) Ue(this, n, n + 7), Ue(this, n + 1, n + 6), Ue(this, n + 2, n + 5), Ue(this, n + 3, n + 4);
    return this;
  };
  m.prototype.toString = function() {
    let e = this.length;
    return e === 0 ? "" : arguments.length === 0 ? Ur(this, 0, e) : ji.apply(this, arguments);
  };
  m.prototype.toLocaleString = m.prototype.toString;
  m.prototype.equals = function(e) {
    if (!m.isBuffer(e)) throw new TypeError("Argument must be a Buffer");
    return this === e ? true : m.compare(this, e) === 0;
  };
  m.prototype.inspect = function() {
    let e = "", n = Li.INSPECT_MAX_BYTES;
    return e = this.toString("hex", 0, n).replace(/(.{2})/g, "$1 ").trim(), this.length > n && (e += " ... "), "<Buffer " + e + ">";
  };
  m.prototype[Symbol.for("nodejs.util.inspect.custom")] = m.prototype.inspect;
  m.prototype.compare = function(e, n, r, o, i) {
    if (e instanceof Uint8Array && (e = m.from(e, e.offset, e.byteLength)), !m.isBuffer(e)) throw new TypeError('The "target" argument must be one of type Buffer or Uint8Array. Received type ' + typeof e);
    if (n === void 0 && (n = 0), r === void 0 && (r = e ? e.length : 0), o === void 0 && (o = 0), i === void 0 && (i = this.length), n < 0 || r > e.length || o < 0 || i > this.length) throw new RangeError("out of range index");
    if (o >= i && n >= r) return 0;
    if (o >= i) return -1;
    if (n >= r) return 1;
    if (n >>>= 0, r >>>= 0, o >>>= 0, i >>>= 0, this === e) return 0;
    let s = i - o, l = r - n, a = Math.min(s, l), c = this.slice(o, i), d = e.slice(n, r);
    for (let p = 0; p < a; ++p) if (c[p] !== d[p]) {
      s = c[p], l = d[p];
      break;
    }
    return s < l ? -1 : l < s ? 1 : 0;
  };
  function Dr(t8, e, n, r, o) {
    if (t8.length === 0) return -1;
    if (typeof n == "string" ? (r = n, n = 0) : n > 2147483647 ? n = 2147483647 : n < -2147483648 && (n = -2147483648), n = +n, Number.isNaN(n) && (n = o ? 0 : t8.length - 1), n < 0 && (n = t8.length + n), n >= t8.length) {
      if (o) return -1;
      n = t8.length - 1;
    } else if (n < 0) if (o) n = 0;
    else return -1;
    if (typeof e == "string" && (e = m.from(e, r)), m.isBuffer(e)) return e.length === 0 ? -1 : Mr(t8, e, n, r, o);
    if (typeof e == "number") return e = e & 255, typeof Uint8Array.prototype.indexOf == "function" ? o ? Uint8Array.prototype.indexOf.call(t8, e, n) : Uint8Array.prototype.lastIndexOf.call(t8, e, n) : Mr(t8, [e], n, r, o);
    throw new TypeError("val must be string, number or Buffer");
  }
  function Mr(t8, e, n, r, o) {
    let i = 1, s = t8.length, l = e.length;
    if (r !== void 0 && (r = String(r).toLowerCase(), r === "ucs2" || r === "ucs-2" || r === "utf16le" || r === "utf-16le")) {
      if (t8.length < 2 || e.length < 2) return -1;
      i = 2, s /= 2, l /= 2, n /= 2;
    }
    function a(d, p) {
      return i === 1 ? d[p] : d.readUInt16BE(p * i);
    }
    let c;
    if (o) {
      let d = -1;
      for (c = n; c < s; c++) if (a(t8, c) === a(e, d === -1 ? 0 : c - d)) {
        if (d === -1 && (d = c), c - d + 1 === l) return d * i;
      } else d !== -1 && (c -= c - d), d = -1;
    } else for (n + l > s && (n = s - l), c = n; c >= 0; c--) {
      let d = true;
      for (let p = 0; p < l; p++) if (a(t8, c + p) !== a(e, p)) {
        d = false;
        break;
      }
      if (d) return c;
    }
    return -1;
  }
  m.prototype.includes = function(e, n, r) {
    return this.indexOf(e, n, r) !== -1;
  };
  m.prototype.indexOf = function(e, n, r) {
    return Dr(this, e, n, r, true);
  };
  m.prototype.lastIndexOf = function(e, n, r) {
    return Dr(this, e, n, r, false);
  };
  function Oi(t8, e, n, r) {
    n = Number(n) || 0;
    let o = t8.length - n;
    r ? (r = Number(r), r > o && (r = o)) : r = o;
    let i = e.length;
    r > i / 2 && (r = i / 2);
    let s;
    for (s = 0; s < r; ++s) {
      let l = parseInt(e.substr(s * 2, 2), 16);
      if (Number.isNaN(l)) return s;
      t8[n + s] = l;
    }
    return s;
  }
  function Ri(t8, e, n, r) {
    return St(Xt(e, t8.length - n), t8, n, r);
  }
  function Pi(t8, e, n, r) {
    return St(qi(e), t8, n, r);
  }
  function Fi(t8, e, n, r) {
    return St(Hr(e), t8, n, r);
  }
  function Di(t8, e, n, r) {
    return St(Wi(e, t8.length - n), t8, n, r);
  }
  m.prototype.write = function(e, n, r, o) {
    if (n === void 0) o = "utf8", r = this.length, n = 0;
    else if (r === void 0 && typeof n == "string") o = n, r = this.length, n = 0;
    else if (isFinite(n)) n = n >>> 0, isFinite(r) ? (r = r >>> 0, o === void 0 && (o = "utf8")) : (o = r, r = void 0);
    else throw new Error("Buffer.write(string, encoding, offset[, length]) is no longer supported");
    let i = this.length - n;
    if ((r === void 0 || r > i) && (r = i), e.length > 0 && (r < 0 || n < 0) || n > this.length) throw new RangeError("Attempt to write outside buffer bounds");
    o || (o = "utf8");
    let s = false;
    for (; ; ) switch (o) {
      case "hex":
        return Oi(this, e, n, r);
      case "utf8":
      case "utf-8":
        return Ri(this, e, n, r);
      case "ascii":
      case "latin1":
      case "binary":
        return Pi(this, e, n, r);
      case "base64":
        return Fi(this, e, n, r);
      case "ucs2":
      case "ucs-2":
      case "utf16le":
      case "utf-16le":
        return Di(this, e, n, r);
      default:
        if (s) throw new TypeError("Unknown encoding: " + o);
        o = ("" + o).toLowerCase(), s = true;
    }
  };
  m.prototype.toJSON = function() {
    return { type: "Buffer", data: Array.prototype.slice.call(this._arr || this, 0) };
  };
  function Ui(t8, e, n) {
    return e === 0 && n === t8.length ? qt(t8) : qt(t8.slice(e, n));
  }
  function Ur(t8, e, n) {
    n = Math.min(t8.length, n);
    let r = [], o = e;
    for (; o < n; ) {
      let i = t8[o], s = null, l = i > 239 ? 4 : i > 223 ? 3 : i > 191 ? 2 : 1;
      if (o + l <= n) {
        let a, c, d, p;
        switch (l) {
          case 1:
            i < 128 && (s = i);
            break;
          case 2:
            a = t8[o + 1], (a & 192) === 128 && (p = (i & 31) << 6 | a & 63, p > 127 && (s = p));
            break;
          case 3:
            a = t8[o + 1], c = t8[o + 2], (a & 192) === 128 && (c & 192) === 128 && (p = (i & 15) << 12 | (a & 63) << 6 | c & 63, p > 2047 && (p < 55296 || p > 57343) && (s = p));
            break;
          case 4:
            a = t8[o + 1], c = t8[o + 2], d = t8[o + 3], (a & 192) === 128 && (c & 192) === 128 && (d & 192) === 128 && (p = (i & 15) << 18 | (a & 63) << 12 | (c & 63) << 6 | d & 63, p > 65535 && p < 1114112 && (s = p));
        }
      }
      s === null ? (s = 65533, l = 1) : s > 65535 && (s -= 65536, r.push(s >>> 10 & 1023 | 55296), s = 56320 | s & 1023), r.push(s), o += l;
    }
    return zi(r);
  }
  var jr = 4096;
  function zi(t8) {
    let e = t8.length;
    if (e <= jr) return String.fromCharCode.apply(String, t8);
    let n = "", r = 0;
    for (; r < e; ) n += String.fromCharCode.apply(String, t8.slice(r, r += jr));
    return n;
  }
  function Bi(t8, e, n) {
    let r = "";
    n = Math.min(t8.length, n);
    for (let o = e; o < n; ++o) r += String.fromCharCode(t8[o] & 127);
    return r;
  }
  function Vi(t8, e, n) {
    let r = "";
    n = Math.min(t8.length, n);
    for (let o = e; o < n; ++o) r += String.fromCharCode(t8[o]);
    return r;
  }
  function Ji(t8, e, n) {
    let r = t8.length;
    (!e || e < 0) && (e = 0), (!n || n < 0 || n > r) && (n = r);
    let o = "";
    for (let i = e; i < n; ++i) o += Ki[t8[i]];
    return o;
  }
  function Gi(t8, e, n) {
    let r = t8.slice(e, n), o = "";
    for (let i = 0; i < r.length - 1; i += 2) o += String.fromCharCode(r[i] + r[i + 1] * 256);
    return o;
  }
  m.prototype.slice = function(e, n) {
    let r = this.length;
    e = ~~e, n = n === void 0 ? r : ~~n, e < 0 ? (e += r, e < 0 && (e = 0)) : e > r && (e = r), n < 0 ? (n += r, n < 0 && (n = 0)) : n > r && (n = r), n < e && (n = e);
    let o = this.subarray(e, n);
    return Object.setPrototypeOf(o, m.prototype), o;
  };
  function le(t8, e, n) {
    if (t8 % 1 !== 0 || t8 < 0) throw new RangeError("offset is not uint");
    if (t8 + e > n) throw new RangeError("Trying to access beyond buffer length");
  }
  m.prototype.readUintLE = m.prototype.readUIntLE = function(e, n, r) {
    e = e >>> 0, n = n >>> 0, r || le(e, n, this.length);
    let o = this[e], i = 1, s = 0;
    for (; ++s < n && (i *= 256); ) o += this[e + s] * i;
    return o;
  };
  m.prototype.readUintBE = m.prototype.readUIntBE = function(e, n, r) {
    e = e >>> 0, n = n >>> 0, r || le(e, n, this.length);
    let o = this[e + --n], i = 1;
    for (; n > 0 && (i *= 256); ) o += this[e + --n] * i;
    return o;
  };
  m.prototype.readUint8 = m.prototype.readUInt8 = function(e, n) {
    return e = e >>> 0, n || le(e, 1, this.length), this[e];
  };
  m.prototype.readUint16LE = m.prototype.readUInt16LE = function(e, n) {
    return e = e >>> 0, n || le(e, 2, this.length), this[e] | this[e + 1] << 8;
  };
  m.prototype.readUint16BE = m.prototype.readUInt16BE = function(e, n) {
    return e = e >>> 0, n || le(e, 2, this.length), this[e] << 8 | this[e + 1];
  };
  m.prototype.readUint32LE = m.prototype.readUInt32LE = function(e, n) {
    return e = e >>> 0, n || le(e, 4, this.length), (this[e] | this[e + 1] << 8 | this[e + 2] << 16) + this[e + 3] * 16777216;
  };
  m.prototype.readUint32BE = m.prototype.readUInt32BE = function(e, n) {
    return e = e >>> 0, n || le(e, 4, this.length), this[e] * 16777216 + (this[e + 1] << 16 | this[e + 2] << 8 | this[e + 3]);
  };
  m.prototype.readBigUInt64LE = function(e) {
    e = e >>> 0, qe(e, "offset");
    let n = this[e], r = this[e + 7];
    (n === void 0 || r === void 0) && it(e, this.length - 8);
    let o = n + this[++e] * 2 ** 8 + this[++e] * 2 ** 16 + this[++e] * 2 ** 24, i = this[++e] + this[++e] * 2 ** 8 + this[++e] * 2 ** 16 + r * 2 ** 24;
    return BigInt(o) + (BigInt(i) << BigInt(32));
  };
  m.prototype.readBigUInt64BE = function(e) {
    e = e >>> 0, qe(e, "offset");
    let n = this[e], r = this[e + 7];
    (n === void 0 || r === void 0) && it(e, this.length - 8);
    let o = n * 2 ** 24 + this[++e] * 2 ** 16 + this[++e] * 2 ** 8 + this[++e], i = this[++e] * 2 ** 24 + this[++e] * 2 ** 16 + this[++e] * 2 ** 8 + r;
    return (BigInt(o) << BigInt(32)) + BigInt(i);
  };
  m.prototype.readIntLE = function(e, n, r) {
    e = e >>> 0, n = n >>> 0, r || le(e, n, this.length);
    let o = this[e], i = 1, s = 0;
    for (; ++s < n && (i *= 256); ) o += this[e + s] * i;
    return i *= 128, o >= i && (o -= Math.pow(2, 8 * n)), o;
  };
  m.prototype.readIntBE = function(e, n, r) {
    e = e >>> 0, n = n >>> 0, r || le(e, n, this.length);
    let o = n, i = 1, s = this[e + --o];
    for (; o > 0 && (i *= 256); ) s += this[e + --o] * i;
    return i *= 128, s >= i && (s -= Math.pow(2, 8 * n)), s;
  };
  m.prototype.readInt8 = function(e, n) {
    return e = e >>> 0, n || le(e, 1, this.length), this[e] & 128 ? (255 - this[e] + 1) * -1 : this[e];
  };
  m.prototype.readInt16LE = function(e, n) {
    e = e >>> 0, n || le(e, 2, this.length);
    let r = this[e] | this[e + 1] << 8;
    return r & 32768 ? r | 4294901760 : r;
  };
  m.prototype.readInt16BE = function(e, n) {
    e = e >>> 0, n || le(e, 2, this.length);
    let r = this[e + 1] | this[e] << 8;
    return r & 32768 ? r | 4294901760 : r;
  };
  m.prototype.readInt32LE = function(e, n) {
    return e = e >>> 0, n || le(e, 4, this.length), this[e] | this[e + 1] << 8 | this[e + 2] << 16 | this[e + 3] << 24;
  };
  m.prototype.readInt32BE = function(e, n) {
    return e = e >>> 0, n || le(e, 4, this.length), this[e] << 24 | this[e + 1] << 16 | this[e + 2] << 8 | this[e + 3];
  };
  m.prototype.readBigInt64LE = function(e) {
    e = e >>> 0, qe(e, "offset");
    let n = this[e], r = this[e + 7];
    (n === void 0 || r === void 0) && it(e, this.length - 8);
    let o = this[e + 4] + this[e + 5] * 2 ** 8 + this[e + 6] * 2 ** 16 + (r << 24);
    return (BigInt(o) << BigInt(32)) + BigInt(n + this[++e] * 2 ** 8 + this[++e] * 2 ** 16 + this[++e] * 2 ** 24);
  };
  m.prototype.readBigInt64BE = function(e) {
    e = e >>> 0, qe(e, "offset");
    let n = this[e], r = this[e + 7];
    (n === void 0 || r === void 0) && it(e, this.length - 8);
    let o = (n << 24) + this[++e] * 2 ** 16 + this[++e] * 2 ** 8 + this[++e];
    return (BigInt(o) << BigInt(32)) + BigInt(this[++e] * 2 ** 24 + this[++e] * 2 ** 16 + this[++e] * 2 ** 8 + r);
  };
  m.prototype.readFloatLE = function(e, n) {
    return e = e >>> 0, n || le(e, 4, this.length), ot(this, e, true, 23, 4);
  };
  m.prototype.readFloatBE = function(e, n) {
    return e = e >>> 0, n || le(e, 4, this.length), ot(this, e, false, 23, 4);
  };
  m.prototype.readDoubleLE = function(e, n) {
    return e = e >>> 0, n || le(e, 8, this.length), ot(this, e, true, 52, 8);
  };
  m.prototype.readDoubleBE = function(e, n) {
    return e = e >>> 0, n || le(e, 8, this.length), ot(this, e, false, 52, 8);
  };
  function me(t8, e, n, r, o, i) {
    if (!m.isBuffer(t8)) throw new TypeError('"buffer" argument must be a Buffer instance');
    if (e > o || e < i) throw new RangeError('"value" argument is out of bounds');
    if (n + r > t8.length) throw new RangeError("Index out of range");
  }
  m.prototype.writeUintLE = m.prototype.writeUIntLE = function(e, n, r, o) {
    if (e = +e, n = n >>> 0, r = r >>> 0, !o) {
      let l = Math.pow(2, 8 * r) - 1;
      me(this, e, n, r, l, 0);
    }
    let i = 1, s = 0;
    for (this[n] = e & 255; ++s < r && (i *= 256); ) this[n + s] = e / i & 255;
    return n + r;
  };
  m.prototype.writeUintBE = m.prototype.writeUIntBE = function(e, n, r, o) {
    if (e = +e, n = n >>> 0, r = r >>> 0, !o) {
      let l = Math.pow(2, 8 * r) - 1;
      me(this, e, n, r, l, 0);
    }
    let i = r - 1, s = 1;
    for (this[n + i] = e & 255; --i >= 0 && (s *= 256); ) this[n + i] = e / s & 255;
    return n + r;
  };
  m.prototype.writeUint8 = m.prototype.writeUInt8 = function(e, n, r) {
    return e = +e, n = n >>> 0, r || me(this, e, n, 1, 255, 0), this[n] = e & 255, n + 1;
  };
  m.prototype.writeUint16LE = m.prototype.writeUInt16LE = function(e, n, r) {
    return e = +e, n = n >>> 0, r || me(this, e, n, 2, 65535, 0), this[n] = e & 255, this[n + 1] = e >>> 8, n + 2;
  };
  m.prototype.writeUint16BE = m.prototype.writeUInt16BE = function(e, n, r) {
    return e = +e, n = n >>> 0, r || me(this, e, n, 2, 65535, 0), this[n] = e >>> 8, this[n + 1] = e & 255, n + 2;
  };
  m.prototype.writeUint32LE = m.prototype.writeUInt32LE = function(e, n, r) {
    return e = +e, n = n >>> 0, r || me(this, e, n, 4, 4294967295, 0), this[n + 3] = e >>> 24, this[n + 2] = e >>> 16, this[n + 1] = e >>> 8, this[n] = e & 255, n + 4;
  };
  m.prototype.writeUint32BE = m.prototype.writeUInt32BE = function(e, n, r) {
    return e = +e, n = n >>> 0, r || me(this, e, n, 4, 4294967295, 0), this[n] = e >>> 24, this[n + 1] = e >>> 16, this[n + 2] = e >>> 8, this[n + 3] = e & 255, n + 4;
  };
  function zr(t8, e, n, r, o) {
    $r(e, r, o, t8, n, 7);
    let i = Number(e & BigInt(4294967295));
    t8[n++] = i, i = i >> 8, t8[n++] = i, i = i >> 8, t8[n++] = i, i = i >> 8, t8[n++] = i;
    let s = Number(e >> BigInt(32) & BigInt(4294967295));
    return t8[n++] = s, s = s >> 8, t8[n++] = s, s = s >> 8, t8[n++] = s, s = s >> 8, t8[n++] = s, n;
  }
  function Br(t8, e, n, r, o) {
    $r(e, r, o, t8, n, 7);
    let i = Number(e & BigInt(4294967295));
    t8[n + 7] = i, i = i >> 8, t8[n + 6] = i, i = i >> 8, t8[n + 5] = i, i = i >> 8, t8[n + 4] = i;
    let s = Number(e >> BigInt(32) & BigInt(4294967295));
    return t8[n + 3] = s, s = s >> 8, t8[n + 2] = s, s = s >> 8, t8[n + 1] = s, s = s >> 8, t8[n] = s, n + 8;
  }
  m.prototype.writeBigUInt64LE = function(e, n = 0) {
    return zr(this, e, n, BigInt(0), BigInt("0xffffffffffffffff"));
  };
  m.prototype.writeBigUInt64BE = function(e, n = 0) {
    return Br(this, e, n, BigInt(0), BigInt("0xffffffffffffffff"));
  };
  m.prototype.writeIntLE = function(e, n, r, o) {
    if (e = +e, n = n >>> 0, !o) {
      let a = Math.pow(2, 8 * r - 1);
      me(this, e, n, r, a - 1, -a);
    }
    let i = 0, s = 1, l = 0;
    for (this[n] = e & 255; ++i < r && (s *= 256); ) e < 0 && l === 0 && this[n + i - 1] !== 0 && (l = 1), this[n + i] = (e / s >> 0) - l & 255;
    return n + r;
  };
  m.prototype.writeIntBE = function(e, n, r, o) {
    if (e = +e, n = n >>> 0, !o) {
      let a = Math.pow(2, 8 * r - 1);
      me(this, e, n, r, a - 1, -a);
    }
    let i = r - 1, s = 1, l = 0;
    for (this[n + i] = e & 255; --i >= 0 && (s *= 256); ) e < 0 && l === 0 && this[n + i + 1] !== 0 && (l = 1), this[n + i] = (e / s >> 0) - l & 255;
    return n + r;
  };
  m.prototype.writeInt8 = function(e, n, r) {
    return e = +e, n = n >>> 0, r || me(this, e, n, 1, 127, -128), e < 0 && (e = 255 + e + 1), this[n] = e & 255, n + 1;
  };
  m.prototype.writeInt16LE = function(e, n, r) {
    return e = +e, n = n >>> 0, r || me(this, e, n, 2, 32767, -32768), this[n] = e & 255, this[n + 1] = e >>> 8, n + 2;
  };
  m.prototype.writeInt16BE = function(e, n, r) {
    return e = +e, n = n >>> 0, r || me(this, e, n, 2, 32767, -32768), this[n] = e >>> 8, this[n + 1] = e & 255, n + 2;
  };
  m.prototype.writeInt32LE = function(e, n, r) {
    return e = +e, n = n >>> 0, r || me(this, e, n, 4, 2147483647, -2147483648), this[n] = e & 255, this[n + 1] = e >>> 8, this[n + 2] = e >>> 16, this[n + 3] = e >>> 24, n + 4;
  };
  m.prototype.writeInt32BE = function(e, n, r) {
    return e = +e, n = n >>> 0, r || me(this, e, n, 4, 2147483647, -2147483648), e < 0 && (e = 4294967295 + e + 1), this[n] = e >>> 24, this[n + 1] = e >>> 16, this[n + 2] = e >>> 8, this[n + 3] = e & 255, n + 4;
  };
  m.prototype.writeBigInt64LE = function(e, n = 0) {
    return zr(this, e, n, -BigInt("0x8000000000000000"), BigInt("0x7fffffffffffffff"));
  };
  m.prototype.writeBigInt64BE = function(e, n = 0) {
    return Br(this, e, n, -BigInt("0x8000000000000000"), BigInt("0x7fffffffffffffff"));
  };
  function Vr(t8, e, n, r, o, i) {
    if (n + r > t8.length) throw new RangeError("Index out of range");
    if (n < 0) throw new RangeError("Index out of range");
  }
  function Jr(t8, e, n, r, o) {
    return e = +e, n = n >>> 0, o || Vr(t8, e, n, 4, 34028234663852886e22, -34028234663852886e22), Wt(t8, e, n, r, 23, 4), n + 4;
  }
  m.prototype.writeFloatLE = function(e, n, r) {
    return Jr(this, e, n, true, r);
  };
  m.prototype.writeFloatBE = function(e, n, r) {
    return Jr(this, e, n, false, r);
  };
  function Gr(t8, e, n, r, o) {
    return e = +e, n = n >>> 0, o || Vr(t8, e, n, 8, 17976931348623157e292, -17976931348623157e292), Wt(t8, e, n, r, 52, 8), n + 8;
  }
  m.prototype.writeDoubleLE = function(e, n, r) {
    return Gr(this, e, n, true, r);
  };
  m.prototype.writeDoubleBE = function(e, n, r) {
    return Gr(this, e, n, false, r);
  };
  m.prototype.copy = function(e, n, r, o) {
    if (!m.isBuffer(e)) throw new TypeError("argument should be a Buffer");
    if (r || (r = 0), !o && o !== 0 && (o = this.length), n >= e.length && (n = e.length), n || (n = 0), o > 0 && o < r && (o = r), o === r || e.length === 0 || this.length === 0) return 0;
    if (n < 0) throw new RangeError("targetStart out of bounds");
    if (r < 0 || r >= this.length) throw new RangeError("Index out of range");
    if (o < 0) throw new RangeError("sourceEnd out of bounds");
    o > this.length && (o = this.length), e.length - n < o - r && (o = e.length - n + r);
    let i = o - r;
    return this === e ? this.copyWithin(n, r, o) : Uint8Array.prototype.set.call(e, this.subarray(r, o), n), i;
  };
  m.prototype.fill = function(e, n, r, o) {
    if (typeof e == "string") {
      if (typeof n == "string" ? (o = n, n = 0, r = this.length) : typeof r == "string" && (o = r, r = this.length), o !== void 0 && typeof o != "string") throw new TypeError("encoding must be a string");
      if (typeof o == "string" && !m.isEncoding(o)) throw new TypeError("Unknown encoding: " + o);
      if (e.length === 1) {
        let s = e.charCodeAt(0);
        (o === "utf8" && s < 128 || o === "latin1") && (e = s);
      }
    } else typeof e == "number" ? e = e & 255 : typeof e == "boolean" && (e = Number(e));
    if (n < 0 || this.length < n || this.length < r) throw new RangeError("Out of range index");
    if (r <= n) return this;
    n = n >>> 0, r = r === void 0 ? this.length : r >>> 0, e || (e = 0);
    let i;
    if (typeof e == "number") for (i = n; i < r; ++i) this[i] = e;
    else {
      let s = m.isBuffer(e) ? e : m.from(e, o), l = s.length;
      if (l === 0) throw new TypeError('The value "' + e + '" is invalid for argument "value"');
      for (i = 0; i < r - n; ++i) this[i + n] = s[i % l];
    }
    return this;
  };
  var Ze = {};
  function nn(t8, e, n) {
    Ze[t8] = class extends n {
      constructor() {
        super(), Object.defineProperty(this, "message", { value: e.apply(this, arguments), writable: true, configurable: true }), this.name = `${this.name} [${t8}]`, this.stack, delete this.name;
      }
      get code() {
        return t8;
      }
      set code(o) {
        Object.defineProperty(this, "code", { configurable: true, enumerable: true, value: o, writable: true });
      }
      toString() {
        return `${this.name} [${t8}]: ${this.message}`;
      }
    };
  }
  nn("ERR_BUFFER_OUT_OF_BOUNDS", function(t8) {
    return t8 ? `${t8} is outside of buffer bounds` : "Attempt to access memory outside buffer bounds";
  }, RangeError);
  nn("ERR_INVALID_ARG_TYPE", function(t8, e) {
    return `The "${t8}" argument must be of type number. Received type ${typeof e}`;
  }, TypeError);
  nn("ERR_OUT_OF_RANGE", function(t8, e, n) {
    let r = `The value of "${t8}" is out of range.`, o = n;
    return Number.isInteger(n) && Math.abs(n) > 2 ** 32 ? o = Or(String(n)) : typeof n == "bigint" && (o = String(n), (n > BigInt(2) ** BigInt(32) || n < -(BigInt(2) ** BigInt(32))) && (o = Or(o)), o += "n"), r += ` It must be ${e}. Received ${o}`, r;
  }, RangeError);
  function Or(t8) {
    let e = "", n = t8.length, r = t8[0] === "-" ? 1 : 0;
    for (; n >= r + 4; n -= 3) e = `_${t8.slice(n - 3, n)}${e}`;
    return `${t8.slice(0, n)}${e}`;
  }
  function $i(t8, e, n) {
    qe(e, "offset"), (t8[e] === void 0 || t8[e + n] === void 0) && it(e, t8.length - (n + 1));
  }
  function $r(t8, e, n, r, o, i) {
    if (t8 > n || t8 < e) {
      let s = typeof e == "bigint" ? "n" : "", l;
      throw i > 3 ? e === 0 || e === BigInt(0) ? l = `>= 0${s} and < 2${s} ** ${(i + 1) * 8}${s}` : l = `>= -(2${s} ** ${(i + 1) * 8 - 1}${s}) and < 2 ** ${(i + 1) * 8 - 1}${s}` : l = `>= ${e}${s} and <= ${n}${s}`, new Ze.ERR_OUT_OF_RANGE("value", l, t8);
    }
    $i(r, o, i);
  }
  function qe(t8, e) {
    if (typeof t8 != "number") throw new Ze.ERR_INVALID_ARG_TYPE(e, "number", t8);
  }
  function it(t8, e, n) {
    throw Math.floor(t8) !== t8 ? (qe(t8, n), new Ze.ERR_OUT_OF_RANGE(n || "offset", "an integer", t8)) : e < 0 ? new Ze.ERR_BUFFER_OUT_OF_BOUNDS() : new Ze.ERR_OUT_OF_RANGE(n || "offset", `>= ${n ? 1 : 0} and <= ${e}`, t8);
  }
  var Hi = /[^+/0-9A-Za-z-_]/g;
  function Zi(t8) {
    if (t8 = t8.split("=")[0], t8 = t8.trim().replace(Hi, ""), t8.length < 2) return "";
    for (; t8.length % 4 !== 0; ) t8 = t8 + "=";
    return t8;
  }
  function Xt(t8, e) {
    e = e || 1 / 0;
    let n, r = t8.length, o = null, i = [];
    for (let s = 0; s < r; ++s) {
      if (n = t8.charCodeAt(s), n > 55295 && n < 57344) {
        if (!o) {
          if (n > 56319) {
            (e -= 3) > -1 && i.push(239, 191, 189);
            continue;
          } else if (s + 1 === r) {
            (e -= 3) > -1 && i.push(239, 191, 189);
            continue;
          }
          o = n;
          continue;
        }
        if (n < 56320) {
          (e -= 3) > -1 && i.push(239, 191, 189), o = n;
          continue;
        }
        n = (o - 55296 << 10 | n - 56320) + 65536;
      } else o && (e -= 3) > -1 && i.push(239, 191, 189);
      if (o = null, n < 128) {
        if ((e -= 1) < 0) break;
        i.push(n);
      } else if (n < 2048) {
        if ((e -= 2) < 0) break;
        i.push(n >> 6 | 192, n & 63 | 128);
      } else if (n < 65536) {
        if ((e -= 3) < 0) break;
        i.push(n >> 12 | 224, n >> 6 & 63 | 128, n & 63 | 128);
      } else if (n < 1114112) {
        if ((e -= 4) < 0) break;
        i.push(n >> 18 | 240, n >> 12 & 63 | 128, n >> 6 & 63 | 128, n & 63 | 128);
      } else throw new Error("Invalid code point");
    }
    return i;
  }
  function qi(t8) {
    let e = [];
    for (let n = 0; n < t8.length; ++n) e.push(t8.charCodeAt(n) & 255);
    return e;
  }
  function Wi(t8, e) {
    let n, r, o, i = [];
    for (let s = 0; s < t8.length && !((e -= 2) < 0); ++s) n = t8.charCodeAt(s), r = n >> 8, o = n % 256, i.push(o), i.push(r);
    return i;
  }
  function Hr(t8) {
    return kr(Zi(t8));
  }
  function St(t8, e, n, r) {
    let o;
    for (o = 0; o < r && !(o + n >= e.length || o >= t8.length); ++o) e[o + n] = t8[o];
    return o;
  }
  var Ki = function() {
    let t8 = "0123456789abcdef", e = new Array(256);
    for (let n = 0; n < 16; ++n) {
      let r = n * 16;
      for (let o = 0; o < 16; ++o) e[r + o] = t8[n] + t8[o];
    }
    return e;
  }();
  var Bt = {};
  vi(Bt, { ArtMethod: () => jt, ArtStackVisitor: () => Fn, DVM_JNI_ENV_OFFSET_SELF: () => _o, HandleVector: () => pt, VariableSizedHandleScope: () => ft, backtrace: () => Yn, deoptimizeBootImage: () => rr, deoptimizeEverything: () => nr, deoptimizeMethod: () => tr, ensureClassInitialized: () => El, getAndroidApiLevel: () => X, getAndroidVersion: () => ht, getApi: () => V, getArtApexVersion: () => $n, getArtClassSpec: () => Zn, getArtFieldSpec: () => Ut, getArtMethodSpec: () => be, getArtThreadFromEnv: () => zt, getArtThreadSpec: () => Qe, isMethodDeoptimized: () => or, makeArtClassLoaderVisitor: () => Qn, makeArtClassVisitor: () => Kn, makeMethodMangler: () => fc, makeObjectVisitorPredicate: () => sr, revertGlobalPatches: () => Xn, translateMethod: () => hc, withAllArtThreadsSuspended: () => Wn, withRunnableArtThread: () => ye });
  var { pageSize: rn, pointerSize: Qi } = Process;
  var on = class {
    constructor(e) {
      this.sliceSize = e, this.slicesPerPage = rn / e, this.pages = [], this.free = [];
    }
    allocateSlice(e, n) {
      let r = e.near === void 0, o = n === 1;
      if (r && o) {
        let i = this.free.pop();
        if (i !== void 0) return i;
      } else if (n < rn) {
        let { free: i } = this, s = i.length, l = o ? null : ptr(n - 1);
        for (let a = 0; a !== s; a++) {
          let c = i[a], d = r || this._isSliceNear(c, e), p = o || c.and(l).isNull();
          if (d && p) return i.splice(a, 1)[0];
        }
      }
      return this._allocatePage(e);
    }
    _allocatePage(e) {
      let n = Memory.alloc(rn, e), { sliceSize: r, slicesPerPage: o } = this;
      for (let i = 1; i !== o; i++) {
        let s = n.add(i * r);
        this.free.push(s);
      }
      return this.pages.push(n), n;
    }
    _isSliceNear(e, n) {
      let r = e.add(this.sliceSize), { near: o, maxDistance: i } = n, s = Zr(o.sub(e)), l = Zr(o.sub(r));
      return s.compare(i) <= 0 && l.compare(i) <= 0;
    }
    freeSlice(e) {
      this.free.push(e);
    }
  };
  function Zr(t8) {
    let e = Qi === 4 ? 31 : 63, n = ptr(1).shl(e).not();
    return t8.and(n);
  }
  function sn(t8) {
    return new on(t8);
  }
  function he(t8, e) {
    if (e !== 0) throw new Error(t8 + " failed: " + e);
  }
  var wt = { v1_0: 805371904, v1_2: 805372416 };
  var It = { canTagObjects: 1 };
  var { pointerSize: Yi } = Process;
  var Xi = { exceptions: "propagate" };
  function Me(t8, e) {
    this.handle = t8, this.vm = e, this.vtable = t8.readPointer();
  }
  Me.prototype.deallocate = st(47, "int32", ["pointer", "pointer"], function(t8, e) {
    return t8(this.handle, e);
  });
  Me.prototype.getLoadedClasses = st(78, "int32", ["pointer", "pointer", "pointer"], function(t8, e, n) {
    let r = t8(this.handle, e, n);
    he("EnvJvmti::getLoadedClasses", r);
  });
  Me.prototype.iterateOverInstancesOfClass = st(112, "int32", ["pointer", "pointer", "int", "pointer", "pointer"], function(t8, e, n, r, o) {
    let i = t8(this.handle, e, n, r, o);
    he("EnvJvmti::iterateOverInstancesOfClass", i);
  });
  Me.prototype.getObjectsWithTags = st(114, "int32", ["pointer", "int", "pointer", "pointer", "pointer", "pointer"], function(t8, e, n, r, o, i) {
    let s = t8(this.handle, e, n, r, o, i);
    he("EnvJvmti::getObjectsWithTags", s);
  });
  Me.prototype.addCapabilities = st(142, "int32", ["pointer", "pointer"], function(t8, e) {
    return t8(this.handle, e);
  });
  function st(t8, e, n, r) {
    let o = null;
    return function() {
      o === null && (o = new NativeFunction(this.vtable.add((t8 - 1) * Yi).readPointer(), e, n, Xi));
      let i = [o];
      return i = i.concat.apply(i, arguments), r.apply(this, i);
    };
  }
  function je(t8, e, { limit: n }) {
    let r = t8, o = null;
    for (let i = 0; i !== n; i++) {
      let s = Instruction.parse(r), l = e(s, o);
      if (l !== null) return l;
      r = s.next, o = s;
    }
    return null;
  }
  function fe(t8) {
    let e = null, n = false;
    return function(...r) {
      return n || (e = t8(...r), n = true), e;
    };
  }
  function y(t8, e) {
    this.handle = t8, this.vm = e;
  }
  var Ct = Process.pointerSize;
  var Pe = 2;
  var es = 28;
  var ts = 34;
  var ns = 37;
  var rs = 40;
  var os = 43;
  var is = 46;
  var ss = 49;
  var as = 52;
  var ls = 55;
  var cs = 58;
  var ds = 61;
  var us = 64;
  var ps = 67;
  var fs = 70;
  var hs = 73;
  var _s = 76;
  var ms = 79;
  var gs = 82;
  var bs = 85;
  var ys = 88;
  var Es = 91;
  var vs = 114;
  var Ss = 117;
  var ws = 120;
  var Is = 123;
  var Cs = 126;
  var As = 129;
  var Ts = 132;
  var Ls = 135;
  var xs = 138;
  var Ns = 141;
  var ks = 95;
  var Ms = 96;
  var js = 97;
  var Os = 98;
  var Rs = 99;
  var Ps = 100;
  var Fs = 101;
  var Ds = 102;
  var Us = 103;
  var zs = 104;
  var Bs = 105;
  var Vs = 106;
  var Js = 107;
  var Gs = 108;
  var $s = 109;
  var Hs = 110;
  var Zs = 111;
  var qs = 112;
  var Ws = 145;
  var Ks = 146;
  var Qs = 147;
  var Ys = 148;
  var Xs = 149;
  var ea = 150;
  var ta = 151;
  var na = 152;
  var ra = 153;
  var oa = 154;
  var ia = 155;
  var sa = 156;
  var aa = 157;
  var la = 158;
  var ca = 159;
  var da = 160;
  var ua = 161;
  var pa = 162;
  var fa = { pointer: ts, uint8: ns, int8: rs, uint16: os, int16: is, int32: ss, int64: as, float: ls, double: cs, void: ds };
  var ha = { pointer: us, uint8: ps, int8: fs, uint16: hs, int16: _s, int32: ms, int64: gs, float: bs, double: ys, void: Es };
  var _a = { pointer: vs, uint8: Ss, int8: ws, uint16: Is, int16: Cs, int32: As, int64: Ts, float: Ls, double: xs, void: Ns };
  var ma = { pointer: ks, uint8: Ms, int8: js, uint16: Os, int16: Rs, int32: Ps, int64: Fs, float: Ds, double: Us };
  var ga = { pointer: zs, uint8: Bs, int8: Vs, uint16: Js, int16: Gs, int32: $s, int64: Hs, float: Zs, double: qs };
  var ba = { pointer: Ws, uint8: Ks, int8: Qs, uint16: Ys, int16: Xs, int32: ea, int64: ta, float: na, double: ra };
  var ya = { pointer: oa, uint8: ia, int8: sa, uint16: aa, int16: la, int32: ca, int64: da, float: ua, double: pa };
  var Wr = { exceptions: "propagate" };
  var an = null;
  var bn = [];
  y.dispose = function(t8) {
    bn.forEach(t8.deleteGlobalRef, t8), bn = [];
  };
  function ze(t8) {
    return bn.push(t8), t8;
  }
  function At(t8) {
    return an === null && (an = t8.handle.readPointer()), an;
  }
  function L(t8, e, n, r) {
    let o = null;
    return function() {
      o === null && (o = new NativeFunction(At(this).add(t8 * Ct).readPointer(), e, n, Wr));
      let i = [o];
      return i = i.concat.apply(i, arguments), r.apply(this, i);
    };
  }
  y.prototype.getVersion = L(4, "int32", ["pointer"], function(t8) {
    return t8(this.handle);
  });
  y.prototype.findClass = L(6, "pointer", ["pointer", "pointer"], function(t8, e) {
    let n = t8(this.handle, Memory.allocUtf8String(e));
    return this.throwIfExceptionPending(), n;
  });
  y.prototype.throwIfExceptionPending = function() {
    let t8 = this.exceptionOccurred();
    if (t8.isNull()) return;
    this.exceptionClear();
    let e = this.newGlobalRef(t8);
    this.deleteLocalRef(t8);
    let n = this.vaMethod("pointer", [])(this.handle, e, this.javaLangObject().toString), r = this.stringFromJni(n);
    this.deleteLocalRef(n);
    let o = new Error(r);
    throw o.$h = e, Script.bindWeak(o, Ea(this.vm, e)), o;
  };
  function Ea(t8, e) {
    return function() {
      t8.perform((n) => {
        n.deleteGlobalRef(e);
      });
    };
  }
  y.prototype.fromReflectedMethod = L(7, "pointer", ["pointer", "pointer"], function(t8, e) {
    return t8(this.handle, e);
  });
  y.prototype.fromReflectedField = L(8, "pointer", ["pointer", "pointer"], function(t8, e) {
    return t8(this.handle, e);
  });
  y.prototype.toReflectedMethod = L(9, "pointer", ["pointer", "pointer", "pointer", "uint8"], function(t8, e, n, r) {
    return t8(this.handle, e, n, r);
  });
  y.prototype.getSuperclass = L(10, "pointer", ["pointer", "pointer"], function(t8, e) {
    return t8(this.handle, e);
  });
  y.prototype.isAssignableFrom = L(11, "uint8", ["pointer", "pointer", "pointer"], function(t8, e, n) {
    return !!t8(this.handle, e, n);
  });
  y.prototype.toReflectedField = L(12, "pointer", ["pointer", "pointer", "pointer", "uint8"], function(t8, e, n, r) {
    return t8(this.handle, e, n, r);
  });
  y.prototype.throw = L(13, "int32", ["pointer", "pointer"], function(t8, e) {
    return t8(this.handle, e);
  });
  y.prototype.exceptionOccurred = L(15, "pointer", ["pointer"], function(t8) {
    return t8(this.handle);
  });
  y.prototype.exceptionDescribe = L(16, "void", ["pointer"], function(t8) {
    t8(this.handle);
  });
  y.prototype.exceptionClear = L(17, "void", ["pointer"], function(t8) {
    t8(this.handle);
  });
  y.prototype.pushLocalFrame = L(19, "int32", ["pointer", "int32"], function(t8, e) {
    return t8(this.handle, e);
  });
  y.prototype.popLocalFrame = L(20, "pointer", ["pointer", "pointer"], function(t8, e) {
    return t8(this.handle, e);
  });
  y.prototype.newGlobalRef = L(21, "pointer", ["pointer", "pointer"], function(t8, e) {
    return t8(this.handle, e);
  });
  y.prototype.deleteGlobalRef = L(22, "void", ["pointer", "pointer"], function(t8, e) {
    t8(this.handle, e);
  });
  y.prototype.deleteLocalRef = L(23, "void", ["pointer", "pointer"], function(t8, e) {
    t8(this.handle, e);
  });
  y.prototype.isSameObject = L(24, "uint8", ["pointer", "pointer", "pointer"], function(t8, e, n) {
    return !!t8(this.handle, e, n);
  });
  y.prototype.newLocalRef = L(25, "pointer", ["pointer", "pointer"], function(t8, e) {
    return t8(this.handle, e);
  });
  y.prototype.allocObject = L(27, "pointer", ["pointer", "pointer"], function(t8, e) {
    return t8(this.handle, e);
  });
  y.prototype.getObjectClass = L(31, "pointer", ["pointer", "pointer"], function(t8, e) {
    return t8(this.handle, e);
  });
  y.prototype.isInstanceOf = L(32, "uint8", ["pointer", "pointer", "pointer"], function(t8, e, n) {
    return !!t8(this.handle, e, n);
  });
  y.prototype.getMethodId = L(33, "pointer", ["pointer", "pointer", "pointer", "pointer"], function(t8, e, n, r) {
    return t8(this.handle, e, Memory.allocUtf8String(n), Memory.allocUtf8String(r));
  });
  y.prototype.getFieldId = L(94, "pointer", ["pointer", "pointer", "pointer", "pointer"], function(t8, e, n, r) {
    return t8(this.handle, e, Memory.allocUtf8String(n), Memory.allocUtf8String(r));
  });
  y.prototype.getIntField = L(100, "int32", ["pointer", "pointer", "pointer"], function(t8, e, n) {
    return t8(this.handle, e, n);
  });
  y.prototype.getStaticMethodId = L(113, "pointer", ["pointer", "pointer", "pointer", "pointer"], function(t8, e, n, r) {
    return t8(this.handle, e, Memory.allocUtf8String(n), Memory.allocUtf8String(r));
  });
  y.prototype.getStaticFieldId = L(144, "pointer", ["pointer", "pointer", "pointer", "pointer"], function(t8, e, n, r) {
    return t8(this.handle, e, Memory.allocUtf8String(n), Memory.allocUtf8String(r));
  });
  y.prototype.getStaticIntField = L(150, "int32", ["pointer", "pointer", "pointer"], function(t8, e, n) {
    return t8(this.handle, e, n);
  });
  y.prototype.getStringLength = L(164, "int32", ["pointer", "pointer"], function(t8, e) {
    return t8(this.handle, e);
  });
  y.prototype.getStringChars = L(165, "pointer", ["pointer", "pointer", "pointer"], function(t8, e) {
    return t8(this.handle, e, NULL);
  });
  y.prototype.releaseStringChars = L(166, "void", ["pointer", "pointer", "pointer"], function(t8, e, n) {
    t8(this.handle, e, n);
  });
  y.prototype.newStringUtf = L(167, "pointer", ["pointer", "pointer"], function(t8, e) {
    let n = Memory.allocUtf8String(e);
    return t8(this.handle, n);
  });
  y.prototype.getStringUtfChars = L(169, "pointer", ["pointer", "pointer", "pointer"], function(t8, e) {
    return t8(this.handle, e, NULL);
  });
  y.prototype.releaseStringUtfChars = L(170, "void", ["pointer", "pointer", "pointer"], function(t8, e, n) {
    t8(this.handle, e, n);
  });
  y.prototype.getArrayLength = L(171, "int32", ["pointer", "pointer"], function(t8, e) {
    return t8(this.handle, e);
  });
  y.prototype.newObjectArray = L(172, "pointer", ["pointer", "int32", "pointer", "pointer"], function(t8, e, n, r) {
    return t8(this.handle, e, n, r);
  });
  y.prototype.getObjectArrayElement = L(173, "pointer", ["pointer", "pointer", "int32"], function(t8, e, n) {
    return t8(this.handle, e, n);
  });
  y.prototype.setObjectArrayElement = L(174, "void", ["pointer", "pointer", "int32", "pointer"], function(t8, e, n, r) {
    t8(this.handle, e, n, r);
  });
  y.prototype.newBooleanArray = L(175, "pointer", ["pointer", "int32"], function(t8, e) {
    return t8(this.handle, e);
  });
  y.prototype.newByteArray = L(176, "pointer", ["pointer", "int32"], function(t8, e) {
    return t8(this.handle, e);
  });
  y.prototype.newCharArray = L(177, "pointer", ["pointer", "int32"], function(t8, e) {
    return t8(this.handle, e);
  });
  y.prototype.newShortArray = L(178, "pointer", ["pointer", "int32"], function(t8, e) {
    return t8(this.handle, e);
  });
  y.prototype.newIntArray = L(179, "pointer", ["pointer", "int32"], function(t8, e) {
    return t8(this.handle, e);
  });
  y.prototype.newLongArray = L(180, "pointer", ["pointer", "int32"], function(t8, e) {
    return t8(this.handle, e);
  });
  y.prototype.newFloatArray = L(181, "pointer", ["pointer", "int32"], function(t8, e) {
    return t8(this.handle, e);
  });
  y.prototype.newDoubleArray = L(182, "pointer", ["pointer", "int32"], function(t8, e) {
    return t8(this.handle, e);
  });
  y.prototype.getBooleanArrayElements = L(183, "pointer", ["pointer", "pointer", "pointer"], function(t8, e) {
    return t8(this.handle, e, NULL);
  });
  y.prototype.getByteArrayElements = L(184, "pointer", ["pointer", "pointer", "pointer"], function(t8, e) {
    return t8(this.handle, e, NULL);
  });
  y.prototype.getCharArrayElements = L(185, "pointer", ["pointer", "pointer", "pointer"], function(t8, e) {
    return t8(this.handle, e, NULL);
  });
  y.prototype.getShortArrayElements = L(186, "pointer", ["pointer", "pointer", "pointer"], function(t8, e) {
    return t8(this.handle, e, NULL);
  });
  y.prototype.getIntArrayElements = L(187, "pointer", ["pointer", "pointer", "pointer"], function(t8, e) {
    return t8(this.handle, e, NULL);
  });
  y.prototype.getLongArrayElements = L(188, "pointer", ["pointer", "pointer", "pointer"], function(t8, e) {
    return t8(this.handle, e, NULL);
  });
  y.prototype.getFloatArrayElements = L(189, "pointer", ["pointer", "pointer", "pointer"], function(t8, e) {
    return t8(this.handle, e, NULL);
  });
  y.prototype.getDoubleArrayElements = L(190, "pointer", ["pointer", "pointer", "pointer"], function(t8, e) {
    return t8(this.handle, e, NULL);
  });
  y.prototype.releaseBooleanArrayElements = L(191, "pointer", ["pointer", "pointer", "pointer", "int32"], function(t8, e, n) {
    t8(this.handle, e, n, Pe);
  });
  y.prototype.releaseByteArrayElements = L(192, "pointer", ["pointer", "pointer", "pointer", "int32"], function(t8, e, n) {
    t8(this.handle, e, n, Pe);
  });
  y.prototype.releaseCharArrayElements = L(193, "pointer", ["pointer", "pointer", "pointer", "int32"], function(t8, e, n) {
    t8(this.handle, e, n, Pe);
  });
  y.prototype.releaseShortArrayElements = L(194, "pointer", ["pointer", "pointer", "pointer", "int32"], function(t8, e, n) {
    t8(this.handle, e, n, Pe);
  });
  y.prototype.releaseIntArrayElements = L(195, "pointer", ["pointer", "pointer", "pointer", "int32"], function(t8, e, n) {
    t8(this.handle, e, n, Pe);
  });
  y.prototype.releaseLongArrayElements = L(196, "pointer", ["pointer", "pointer", "pointer", "int32"], function(t8, e, n) {
    t8(this.handle, e, n, Pe);
  });
  y.prototype.releaseFloatArrayElements = L(197, "pointer", ["pointer", "pointer", "pointer", "int32"], function(t8, e, n) {
    t8(this.handle, e, n, Pe);
  });
  y.prototype.releaseDoubleArrayElements = L(198, "pointer", ["pointer", "pointer", "pointer", "int32"], function(t8, e, n) {
    t8(this.handle, e, n, Pe);
  });
  y.prototype.getByteArrayRegion = L(200, "void", ["pointer", "pointer", "int", "int", "pointer"], function(t8, e, n, r, o) {
    t8(this.handle, e, n, r, o);
  });
  y.prototype.setBooleanArrayRegion = L(207, "void", ["pointer", "pointer", "int32", "int32", "pointer"], function(t8, e, n, r, o) {
    t8(this.handle, e, n, r, o);
  });
  y.prototype.setByteArrayRegion = L(208, "void", ["pointer", "pointer", "int32", "int32", "pointer"], function(t8, e, n, r, o) {
    t8(this.handle, e, n, r, o);
  });
  y.prototype.setCharArrayRegion = L(209, "void", ["pointer", "pointer", "int32", "int32", "pointer"], function(t8, e, n, r, o) {
    t8(this.handle, e, n, r, o);
  });
  y.prototype.setShortArrayRegion = L(210, "void", ["pointer", "pointer", "int32", "int32", "pointer"], function(t8, e, n, r, o) {
    t8(this.handle, e, n, r, o);
  });
  y.prototype.setIntArrayRegion = L(211, "void", ["pointer", "pointer", "int32", "int32", "pointer"], function(t8, e, n, r, o) {
    t8(this.handle, e, n, r, o);
  });
  y.prototype.setLongArrayRegion = L(212, "void", ["pointer", "pointer", "int32", "int32", "pointer"], function(t8, e, n, r, o) {
    t8(this.handle, e, n, r, o);
  });
  y.prototype.setFloatArrayRegion = L(213, "void", ["pointer", "pointer", "int32", "int32", "pointer"], function(t8, e, n, r, o) {
    t8(this.handle, e, n, r, o);
  });
  y.prototype.setDoubleArrayRegion = L(214, "void", ["pointer", "pointer", "int32", "int32", "pointer"], function(t8, e, n, r, o) {
    t8(this.handle, e, n, r, o);
  });
  y.prototype.registerNatives = L(215, "int32", ["pointer", "pointer", "pointer", "int32"], function(t8, e, n, r) {
    return t8(this.handle, e, n, r);
  });
  y.prototype.monitorEnter = L(217, "int32", ["pointer", "pointer"], function(t8, e) {
    return t8(this.handle, e);
  });
  y.prototype.monitorExit = L(218, "int32", ["pointer", "pointer"], function(t8, e) {
    return t8(this.handle, e);
  });
  y.prototype.getDirectBufferAddress = L(230, "pointer", ["pointer", "pointer"], function(t8, e) {
    return t8(this.handle, e);
  });
  y.prototype.getObjectRefType = L(232, "int32", ["pointer", "pointer"], function(t8, e) {
    return t8(this.handle, e);
  });
  var qr = /* @__PURE__ */ new Map();
  function Tt(t8, e, n, r) {
    return En(this, "p", Sa, t8, e, n, r);
  }
  function yn(t8, e, n, r) {
    return En(this, "v", wa, t8, e, n, r);
  }
  function va(t8, e, n, r) {
    return En(this, "n", Ia, t8, e, n, r);
  }
  function En(t8, e, n, r, o, i, s) {
    if (s !== void 0) return n(t8, r, o, i, s);
    let l = [r, e, o].concat(i).join("|"), a = qr.get(l);
    return a === void 0 && (a = n(t8, r, o, i, Wr), qr.set(l, a)), a;
  }
  function Sa(t8, e, n, r, o) {
    return new NativeFunction(At(t8).add(e * Ct).readPointer(), n, ["pointer", "pointer", "pointer"].concat(r), o);
  }
  function wa(t8, e, n, r, o) {
    return new NativeFunction(At(t8).add(e * Ct).readPointer(), n, ["pointer", "pointer", "pointer", "..."].concat(r), o);
  }
  function Ia(t8, e, n, r, o) {
    return new NativeFunction(At(t8).add(e * Ct).readPointer(), n, ["pointer", "pointer", "pointer", "pointer", "..."].concat(r), o);
  }
  y.prototype.constructor = function(t8, e) {
    return yn.call(this, es, "pointer", t8, e);
  };
  y.prototype.vaMethod = function(t8, e, n) {
    let r = fa[t8];
    if (r === void 0) throw new Error("Unsupported type: " + t8);
    return yn.call(this, r, t8, e, n);
  };
  y.prototype.nonvirtualVaMethod = function(t8, e, n) {
    let r = ha[t8];
    if (r === void 0) throw new Error("Unsupported type: " + t8);
    return va.call(this, r, t8, e, n);
  };
  y.prototype.staticVaMethod = function(t8, e, n) {
    let r = _a[t8];
    if (r === void 0) throw new Error("Unsupported type: " + t8);
    return yn.call(this, r, t8, e, n);
  };
  y.prototype.getField = function(t8) {
    let e = ma[t8];
    if (e === void 0) throw new Error("Unsupported type: " + t8);
    return Tt.call(this, e, t8, []);
  };
  y.prototype.getStaticField = function(t8) {
    let e = ba[t8];
    if (e === void 0) throw new Error("Unsupported type: " + t8);
    return Tt.call(this, e, t8, []);
  };
  y.prototype.setField = function(t8) {
    let e = ga[t8];
    if (e === void 0) throw new Error("Unsupported type: " + t8);
    return Tt.call(this, e, "void", [t8]);
  };
  y.prototype.setStaticField = function(t8) {
    let e = ya[t8];
    if (e === void 0) throw new Error("Unsupported type: " + t8);
    return Tt.call(this, e, "void", [t8]);
  };
  var ln = null;
  y.prototype.javaLangClass = function() {
    if (ln === null) {
      let t8 = this.findClass("java/lang/Class");
      try {
        let e = this.getMethodId.bind(this, t8);
        ln = { handle: ze(this.newGlobalRef(t8)), getName: e("getName", "()Ljava/lang/String;"), getSimpleName: e("getSimpleName", "()Ljava/lang/String;"), getGenericSuperclass: e("getGenericSuperclass", "()Ljava/lang/reflect/Type;"), getDeclaredConstructors: e("getDeclaredConstructors", "()[Ljava/lang/reflect/Constructor;"), getDeclaredMethods: e("getDeclaredMethods", "()[Ljava/lang/reflect/Method;"), getDeclaredFields: e("getDeclaredFields", "()[Ljava/lang/reflect/Field;"), isArray: e("isArray", "()Z"), isPrimitive: e("isPrimitive", "()Z"), isInterface: e("isInterface", "()Z"), getComponentType: e("getComponentType", "()Ljava/lang/Class;") };
      } finally {
        this.deleteLocalRef(t8);
      }
    }
    return ln;
  };
  var cn = null;
  y.prototype.javaLangObject = function() {
    if (cn === null) {
      let t8 = this.findClass("java/lang/Object");
      try {
        let e = this.getMethodId.bind(this, t8);
        cn = { handle: ze(this.newGlobalRef(t8)), toString: e("toString", "()Ljava/lang/String;"), getClass: e("getClass", "()Ljava/lang/Class;") };
      } finally {
        this.deleteLocalRef(t8);
      }
    }
    return cn;
  };
  var dn = null;
  y.prototype.javaLangReflectConstructor = function() {
    if (dn === null) {
      let t8 = this.findClass("java/lang/reflect/Constructor");
      try {
        dn = { getGenericParameterTypes: this.getMethodId(t8, "getGenericParameterTypes", "()[Ljava/lang/reflect/Type;") };
      } finally {
        this.deleteLocalRef(t8);
      }
    }
    return dn;
  };
  var un = null;
  y.prototype.javaLangReflectMethod = function() {
    if (un === null) {
      let t8 = this.findClass("java/lang/reflect/Method");
      try {
        let e = this.getMethodId.bind(this, t8);
        un = { getName: e("getName", "()Ljava/lang/String;"), getGenericParameterTypes: e("getGenericParameterTypes", "()[Ljava/lang/reflect/Type;"), getParameterTypes: e("getParameterTypes", "()[Ljava/lang/Class;"), getGenericReturnType: e("getGenericReturnType", "()Ljava/lang/reflect/Type;"), getGenericExceptionTypes: e("getGenericExceptionTypes", "()[Ljava/lang/reflect/Type;"), getModifiers: e("getModifiers", "()I"), isVarArgs: e("isVarArgs", "()Z") };
      } finally {
        this.deleteLocalRef(t8);
      }
    }
    return un;
  };
  var pn = null;
  y.prototype.javaLangReflectField = function() {
    if (pn === null) {
      let t8 = this.findClass("java/lang/reflect/Field");
      try {
        let e = this.getMethodId.bind(this, t8);
        pn = { getName: e("getName", "()Ljava/lang/String;"), getType: e("getType", "()Ljava/lang/Class;"), getGenericType: e("getGenericType", "()Ljava/lang/reflect/Type;"), getModifiers: e("getModifiers", "()I"), toString: e("toString", "()Ljava/lang/String;") };
      } finally {
        this.deleteLocalRef(t8);
      }
    }
    return pn;
  };
  var fn = null;
  y.prototype.javaLangReflectTypeVariable = function() {
    if (fn === null) {
      let t8 = this.findClass("java/lang/reflect/TypeVariable");
      try {
        let e = this.getMethodId.bind(this, t8);
        fn = { handle: ze(this.newGlobalRef(t8)), getName: e("getName", "()Ljava/lang/String;"), getBounds: e("getBounds", "()[Ljava/lang/reflect/Type;"), getGenericDeclaration: e("getGenericDeclaration", "()Ljava/lang/reflect/GenericDeclaration;") };
      } finally {
        this.deleteLocalRef(t8);
      }
    }
    return fn;
  };
  var hn = null;
  y.prototype.javaLangReflectWildcardType = function() {
    if (hn === null) {
      let t8 = this.findClass("java/lang/reflect/WildcardType");
      try {
        let e = this.getMethodId.bind(this, t8);
        hn = { handle: ze(this.newGlobalRef(t8)), getLowerBounds: e("getLowerBounds", "()[Ljava/lang/reflect/Type;"), getUpperBounds: e("getUpperBounds", "()[Ljava/lang/reflect/Type;") };
      } finally {
        this.deleteLocalRef(t8);
      }
    }
    return hn;
  };
  var _n = null;
  y.prototype.javaLangReflectGenericArrayType = function() {
    if (_n === null) {
      let t8 = this.findClass("java/lang/reflect/GenericArrayType");
      try {
        _n = { handle: ze(this.newGlobalRef(t8)), getGenericComponentType: this.getMethodId(t8, "getGenericComponentType", "()Ljava/lang/reflect/Type;") };
      } finally {
        this.deleteLocalRef(t8);
      }
    }
    return _n;
  };
  var mn = null;
  y.prototype.javaLangReflectParameterizedType = function() {
    if (mn === null) {
      let t8 = this.findClass("java/lang/reflect/ParameterizedType");
      try {
        let e = this.getMethodId.bind(this, t8);
        mn = { handle: ze(this.newGlobalRef(t8)), getActualTypeArguments: e("getActualTypeArguments", "()[Ljava/lang/reflect/Type;"), getRawType: e("getRawType", "()Ljava/lang/reflect/Type;"), getOwnerType: e("getOwnerType", "()Ljava/lang/reflect/Type;") };
      } finally {
        this.deleteLocalRef(t8);
      }
    }
    return mn;
  };
  var gn = null;
  y.prototype.javaLangString = function() {
    if (gn === null) {
      let t8 = this.findClass("java/lang/String");
      try {
        gn = { handle: ze(this.newGlobalRef(t8)) };
      } finally {
        this.deleteLocalRef(t8);
      }
    }
    return gn;
  };
  y.prototype.getClassName = function(t8) {
    let e = this.vaMethod("pointer", [])(this.handle, t8, this.javaLangClass().getName);
    try {
      return this.stringFromJni(e);
    } finally {
      this.deleteLocalRef(e);
    }
  };
  y.prototype.getObjectClassName = function(t8) {
    let e = this.getObjectClass(t8);
    try {
      return this.getClassName(e);
    } finally {
      this.deleteLocalRef(e);
    }
  };
  y.prototype.getActualTypeArgument = function(t8) {
    let e = this.vaMethod("pointer", [])(this.handle, t8, this.javaLangReflectParameterizedType().getActualTypeArguments);
    if (this.throwIfExceptionPending(), !e.isNull()) try {
      return this.getTypeNameFromFirstTypeElement(e);
    } finally {
      this.deleteLocalRef(e);
    }
  };
  y.prototype.getTypeNameFromFirstTypeElement = function(t8) {
    if (this.getArrayLength(t8) > 0) {
      let n = this.getObjectArrayElement(t8, 0);
      try {
        return this.getTypeName(n);
      } finally {
        this.deleteLocalRef(n);
      }
    } else return "java.lang.Object";
  };
  y.prototype.getTypeName = function(t8, e) {
    let n = this.vaMethod("pointer", []);
    if (this.isInstanceOf(t8, this.javaLangClass().handle)) return this.getClassName(t8);
    if (this.isInstanceOf(t8, this.javaLangReflectGenericArrayType().handle)) return this.getArrayTypeName(t8);
    if (this.isInstanceOf(t8, this.javaLangReflectParameterizedType().handle)) {
      let r = n(this.handle, t8, this.javaLangReflectParameterizedType().getRawType);
      this.throwIfExceptionPending();
      let o;
      try {
        o = this.getTypeName(r);
      } finally {
        this.deleteLocalRef(r);
      }
      return e && (o += "<" + this.getActualTypeArgument(t8) + ">"), o;
    } else return this.isInstanceOf(t8, this.javaLangReflectTypeVariable().handle) || this.isInstanceOf(t8, this.javaLangReflectWildcardType().handle), "java.lang.Object";
  };
  y.prototype.getArrayTypeName = function(t8) {
    let e = this.vaMethod("pointer", []);
    if (this.isInstanceOf(t8, this.javaLangClass().handle)) return this.getClassName(t8);
    if (this.isInstanceOf(t8, this.javaLangReflectGenericArrayType().handle)) {
      let n = e(this.handle, t8, this.javaLangReflectGenericArrayType().getGenericComponentType);
      this.throwIfExceptionPending();
      try {
        return "[L" + this.getTypeName(n) + ";";
      } finally {
        this.deleteLocalRef(n);
      }
    } else return "[Ljava.lang.Object;";
  };
  y.prototype.stringFromJni = function(t8) {
    let e = this.getStringChars(t8);
    if (e.isNull()) throw new Error("Unable to access string");
    try {
      let n = this.getStringLength(t8);
      return e.readUtf16String(n);
    } finally {
      this.releaseStringChars(t8, e);
    }
  };
  var Kr = 65542;
  var We = Process.pointerSize;
  var vn = Process.getCurrentThreadId();
  var Be = /* @__PURE__ */ new Map();
  var at = /* @__PURE__ */ new Map();
  function Le(t8) {
    let e = t8.vm, n = null, r = null, o = null;
    function i() {
      let l = e.readPointer(), a = { exceptions: "propagate" };
      n = new NativeFunction(l.add(4 * We).readPointer(), "int32", ["pointer", "pointer", "pointer"], a), r = new NativeFunction(l.add(5 * We).readPointer(), "int32", ["pointer"], a), o = new NativeFunction(l.add(6 * We).readPointer(), "int32", ["pointer", "pointer", "int32"], a);
    }
    this.handle = e, this.perform = function(l) {
      let a = Process.getCurrentThreadId(), c = s(a);
      if (c !== null) return l(c);
      let d = this._tryGetEnv(), p = d !== null;
      p || (d = this.attachCurrentThread(), Be.set(a, true)), this.link(a, d);
      try {
        return l(d);
      } finally {
        let f = a === vn;
        if (f || this.unlink(a), !p && !f) {
          let u = Be.get(a);
          Be.delete(a), u && this.detachCurrentThread();
        }
      }
    }, this.attachCurrentThread = function() {
      let l = Memory.alloc(We);
      return he("VM::AttachCurrentThread", n(e, l, NULL)), new y(l.readPointer(), this);
    }, this.detachCurrentThread = function() {
      he("VM::DetachCurrentThread", r(e));
    }, this.preventDetachDueToClassLoader = function() {
      let l = Process.getCurrentThreadId();
      Be.has(l) && Be.set(l, false);
    }, this.getEnv = function() {
      let l = s(Process.getCurrentThreadId());
      if (l !== null) return l;
      let a = Memory.alloc(We), c = o(e, a, Kr);
      if (c === -2) throw new Error("Current thread is not attached to the Java VM; please move this code inside a Java.perform() callback");
      return he("VM::GetEnv", c), new y(a.readPointer(), this);
    }, this.tryGetEnv = function() {
      let l = s(Process.getCurrentThreadId());
      return l !== null ? l : this._tryGetEnv();
    }, this._tryGetEnv = function() {
      let l = this.tryGetEnvHandle(Kr);
      return l === null ? null : new y(l, this);
    }, this.tryGetEnvHandle = function(l) {
      let a = Memory.alloc(We);
      return o(e, a, l) !== 0 ? null : a.readPointer();
    }, this.makeHandleDestructor = function(l) {
      return () => {
        this.perform((a) => {
          a.deleteGlobalRef(l);
        });
      };
    }, this.link = function(l, a) {
      let c = at.get(l);
      c === void 0 ? at.set(l, [a, 1]) : c[1]++;
    }, this.unlink = function(l) {
      let a = at.get(l);
      a[1] === 1 ? at.delete(l) : a[1]--;
    };
    function s(l) {
      let a = at.get(l);
      return a === void 0 ? null : a[0];
    }
    i.call(this);
  }
  Le.dispose = function(t8) {
    Be.get(vn) === true && (Be.delete(vn), t8.detachCurrentThread());
  };
  var Ca = 4;
  var S = Process.pointerSize;
  var { readU32: Aa, readPointer: Ta, writeU32: La, writePointer: xa } = NativePointer.prototype;
  var Na = 1;
  var ka = 8;
  var Ma = 16;
  var kt = 256;
  var ja = 524288;
  var Oa = 2097152;
  var ho = 1073741824;
  var Ra = 524288;
  var Pa = 134217728;
  var Mn = 1048576;
  var Fa = 2097152;
  var Da = 268435456;
  var Ua = 268435456;
  var za = 0;
  var jn = 3;
  var On = 5;
  var Gn = ptr(1).not();
  var Ba = 2147467263;
  var Va = 4294963200;
  var Dt = 17 * S;
  var Ja = 18 * S;
  var _o = 12;
  var Ga = 112;
  var $a = 116;
  var Ha = 0;
  var wn = 56;
  var Qr = 4;
  var Za = 8;
  var qa = 10;
  var Wa = 12;
  var Ka = 14;
  var Qa = 28;
  var Ya = 36;
  var Xa = 0;
  var el = 1;
  var tl = 2;
  var nl = 3;
  var rl = 4;
  var ol = 5;
  var il = 6;
  var sl = 7;
  var Yr = 2147483648;
  var al = 28;
  var ut = 3 * S;
  var ll = 3 * S;
  var cl = 1;
  var dl = 1;
  var mo = fe(Sl);
  var ul = fe(Rl);
  var be = fe(Fl);
  var Qe = fe(Dl);
  var pl = fe(Ul);
  var fl = fe(ql);
  var ht = fe(Jl);
  var go = fe(Gl);
  var X = fe($l);
  var $n = fe(Hl);
  var hl = fe(Yl);
  var _l = Process.arch === "ia32" ? Uc : Dc;
  var W = { exceptions: "propagate" };
  var lt = {};
  var In = null;
  var Cn = null;
  var bo = null;
  var re = null;
  var Hn = [];
  var Mt = /* @__PURE__ */ new Map();
  var Xr = /* @__PURE__ */ new Map();
  var yo = [];
  var An = null;
  var eo = 0;
  var to = false;
  var no = false;
  var ct = null;
  var ml = [];
  var Tn = null;
  var Lt = null;
  function V() {
    return In === null && (In = gl()), In;
  }
  function gl() {
    let t8 = Process.enumerateModules().filter((u) => /^lib(art|dvm).so$/.test(u.name)).filter((u) => !/\/system\/fake-libs/.test(u.path));
    if (t8.length === 0) return null;
    let e = t8[0], n = e.name.indexOf("art") !== -1 ? "art" : "dalvik", r = n === "art", o = { module: e, find(u) {
      let { module: _ } = this, h = _.findExportByName(u);
      return h === null && (h = _.findSymbolByName(u)), h;
    }, flavor: n, addLocalReference: null };
    o.isApiLevel34OrApexEquivalent = r && (o.find("_ZN3art7AppInfo29GetPrimaryApkReferenceProfileEv") !== null || o.find("_ZN3art6Thread15RunFlipFunctionEPS0_") !== null);
    let i = r ? { functions: { JNI_GetCreatedJavaVMs: ["JNI_GetCreatedJavaVMs", "int", ["pointer", "int", "pointer"]], artInterpreterToCompiledCodeBridge: function(u) {
      this.artInterpreterToCompiledCodeBridge = u;
    }, _ZN3art9JavaVMExt12AddGlobalRefEPNS_6ThreadENS_6ObjPtrINS_6mirror6ObjectEEE: ["art::JavaVMExt::AddGlobalRef", "pointer", ["pointer", "pointer", "pointer"]], _ZN3art9JavaVMExt12AddGlobalRefEPNS_6ThreadEPNS_6mirror6ObjectE: ["art::JavaVMExt::AddGlobalRef", "pointer", ["pointer", "pointer", "pointer"]], _ZN3art17ReaderWriterMutex13ExclusiveLockEPNS_6ThreadE: ["art::ReaderWriterMutex::ExclusiveLock", "void", ["pointer", "pointer"]], _ZN3art17ReaderWriterMutex15ExclusiveUnlockEPNS_6ThreadE: ["art::ReaderWriterMutex::ExclusiveUnlock", "void", ["pointer", "pointer"]], _ZN3art22IndirectReferenceTable3AddEjPNS_6mirror6ObjectE: function(u) {
      this["art::IndirectReferenceTable::Add"] = new NativeFunction(u, "pointer", ["pointer", "uint", "pointer"], W);
    }, _ZN3art22IndirectReferenceTable3AddENS_15IRTSegmentStateENS_6ObjPtrINS_6mirror6ObjectEEE: function(u) {
      this["art::IndirectReferenceTable::Add"] = new NativeFunction(u, "pointer", ["pointer", "uint", "pointer"], W);
    }, _ZN3art9JavaVMExt12DecodeGlobalEPv: function(u) {
      let _;
      X() >= 26 ? _ = _l(u, ["pointer", "pointer"]) : _ = new NativeFunction(u, "pointer", ["pointer", "pointer"], W), this["art::JavaVMExt::DecodeGlobal"] = function(h, g, b) {
        return _(h, b);
      };
    }, _ZN3art9JavaVMExt12DecodeGlobalEPNS_6ThreadEPv: ["art::JavaVMExt::DecodeGlobal", "pointer", ["pointer", "pointer", "pointer"]], _ZNK3art6Thread19DecodeGlobalJObjectEP8_jobject: ["art::Thread::DecodeJObject", "pointer", ["pointer", "pointer"]], _ZNK3art6Thread13DecodeJObjectEP8_jobject: ["art::Thread::DecodeJObject", "pointer", ["pointer", "pointer"]], _ZN3art10ThreadList10SuspendAllEPKcb: ["art::ThreadList::SuspendAll", "void", ["pointer", "pointer", "bool"]], _ZN3art10ThreadList10SuspendAllEv: function(u) {
      let _ = new NativeFunction(u, "void", ["pointer"], W);
      this["art::ThreadList::SuspendAll"] = function(h, g, b) {
        return _(h);
      };
    }, _ZN3art10ThreadList9ResumeAllEv: ["art::ThreadList::ResumeAll", "void", ["pointer"]], _ZN3art11ClassLinker12VisitClassesEPNS_12ClassVisitorE: ["art::ClassLinker::VisitClasses", "void", ["pointer", "pointer"]], _ZN3art11ClassLinker12VisitClassesEPFbPNS_6mirror5ClassEPvES4_: function(u) {
      let _ = new NativeFunction(u, "void", ["pointer", "pointer", "pointer"], W);
      this["art::ClassLinker::VisitClasses"] = function(h, g) {
        _(h, g, NULL);
      };
    }, _ZNK3art11ClassLinker17VisitClassLoadersEPNS_18ClassLoaderVisitorE: ["art::ClassLinker::VisitClassLoaders", "void", ["pointer", "pointer"]], _ZN3art2gc4Heap12VisitObjectsEPFvPNS_6mirror6ObjectEPvES5_: ["art::gc::Heap::VisitObjects", "void", ["pointer", "pointer", "pointer"]], _ZN3art2gc4Heap12GetInstancesERNS_24VariableSizedHandleScopeENS_6HandleINS_6mirror5ClassEEEiRNSt3__16vectorINS4_INS5_6ObjectEEENS8_9allocatorISB_EEEE: ["art::gc::Heap::GetInstances", "void", ["pointer", "pointer", "pointer", "int", "pointer"]], _ZN3art2gc4Heap12GetInstancesERNS_24VariableSizedHandleScopeENS_6HandleINS_6mirror5ClassEEEbiRNSt3__16vectorINS4_INS5_6ObjectEEENS8_9allocatorISB_EEEE: function(u) {
      let _ = new NativeFunction(u, "void", ["pointer", "pointer", "pointer", "bool", "int", "pointer"], W);
      this["art::gc::Heap::GetInstances"] = function(h, g, b, E, x) {
        _(h, g, b, 0, E, x);
      };
    }, _ZN3art12StackVisitorC2EPNS_6ThreadEPNS_7ContextENS0_13StackWalkKindEjb: ["art::StackVisitor::StackVisitor", "void", ["pointer", "pointer", "pointer", "uint", "uint", "bool"]], _ZN3art12StackVisitorC2EPNS_6ThreadEPNS_7ContextENS0_13StackWalkKindEmb: ["art::StackVisitor::StackVisitor", "void", ["pointer", "pointer", "pointer", "uint", "size_t", "bool"]], _ZN3art12StackVisitor9WalkStackILNS0_16CountTransitionsE0EEEvb: ["art::StackVisitor::WalkStack", "void", ["pointer", "bool"]], _ZNK3art12StackVisitor9GetMethodEv: ["art::StackVisitor::GetMethod", "pointer", ["pointer"]], _ZNK3art12StackVisitor16DescribeLocationEv: function(u) {
      this["art::StackVisitor::DescribeLocation"] = Nt(u, ["pointer"]);
    }, _ZNK3art12StackVisitor24GetCurrentQuickFrameInfoEv: function(u) {
      this["art::StackVisitor::GetCurrentQuickFrameInfo"] = Ql(u);
    }, _ZN3art7Context6CreateEv: ["art::Context::Create", "pointer", []], _ZN3art6Thread18GetLongJumpContextEv: ["art::Thread::GetLongJumpContext", "pointer", ["pointer"]], _ZN3art6mirror5Class13GetDescriptorEPNSt3__112basic_stringIcNS2_11char_traitsIcEENS2_9allocatorIcEEEE: function(u) {
      this["art::mirror::Class::GetDescriptor"] = u;
    }, _ZN3art6mirror5Class11GetLocationEv: function(u) {
      this["art::mirror::Class::GetLocation"] = Nt(u, ["pointer"]);
    }, _ZN3art9ArtMethod12PrettyMethodEb: function(u) {
      this["art::ArtMethod::PrettyMethod"] = Nt(u, ["pointer", "bool"]);
    }, _ZN3art12PrettyMethodEPNS_9ArtMethodEb: function(u) {
      this["art::ArtMethod::PrettyMethodNullSafe"] = Nt(u, ["pointer", "bool"]);
    }, _ZN3art6Thread14CurrentFromGdbEv: ["art::Thread::CurrentFromGdb", "pointer", []], _ZN3art6mirror6Object5CloneEPNS_6ThreadE: function(u) {
      this["art::mirror::Object::Clone"] = new NativeFunction(u, "pointer", ["pointer", "pointer"], W);
    }, _ZN3art6mirror6Object5CloneEPNS_6ThreadEm: function(u) {
      let _ = new NativeFunction(u, "pointer", ["pointer", "pointer", "pointer"], W);
      this["art::mirror::Object::Clone"] = function(h, g) {
        let b = NULL;
        return _(h, g, b);
      };
    }, _ZN3art6mirror6Object5CloneEPNS_6ThreadEj: function(u) {
      let _ = new NativeFunction(u, "pointer", ["pointer", "pointer", "uint"], W);
      this["art::mirror::Object::Clone"] = function(h, g) {
        return _(h, g, 0);
      };
    }, _ZN3art7Runtime22CreateCalleeSaveMethodEv: ["art::Runtime::CreateCalleeSaveMethod", "pointer", ["pointer"]], _ZN3art3Dbg14SetJdwpAllowedEb: ["art::Dbg::SetJdwpAllowed", "void", ["bool"]], _ZN3art3Dbg13ConfigureJdwpERKNS_4JDWP11JdwpOptionsE: ["art::Dbg::ConfigureJdwp", "void", ["pointer"]], _ZN3art31InternalDebuggerControlCallback13StartDebuggerEv: ["art::InternalDebuggerControlCallback::StartDebugger", "void", ["pointer"]], _ZN3art3Dbg9StartJdwpEv: ["art::Dbg::StartJdwp", "void", []], _ZN3art3Dbg8GoActiveEv: ["art::Dbg::GoActive", "void", []], _ZN3art3Dbg21RequestDeoptimizationERKNS_21DeoptimizationRequestE: ["art::Dbg::RequestDeoptimization", "void", ["pointer"]], _ZN3art3Dbg20ManageDeoptimizationEv: ["art::Dbg::ManageDeoptimization", "void", []], _ZN3art15instrumentation15Instrumentation20EnableDeoptimizationEv: ["art::Instrumentation::EnableDeoptimization", "void", ["pointer"]], _ZN3art15instrumentation15Instrumentation20DeoptimizeEverythingEPKc: ["art::Instrumentation::DeoptimizeEverything", "void", ["pointer", "pointer"]], _ZN3art15instrumentation15Instrumentation20DeoptimizeEverythingEv: function(u) {
      let _ = new NativeFunction(u, "void", ["pointer"], W);
      this["art::Instrumentation::DeoptimizeEverything"] = function(h, g) {
        _(h);
      };
    }, _ZN3art7Runtime19DeoptimizeBootImageEv: ["art::Runtime::DeoptimizeBootImage", "void", ["pointer"]], _ZN3art15instrumentation15Instrumentation10DeoptimizeEPNS_9ArtMethodE: ["art::Instrumentation::Deoptimize", "void", ["pointer", "pointer"]], _ZN3art15instrumentation15Instrumentation13IsDeoptimizedEPNS_9ArtMethodE: ["art::Instrumentation::IsDeoptimized", "bool", ["pointer", "pointer"]], _ZN3art3jni12JniIdManager14DecodeMethodIdEP10_jmethodID: ["art::jni::JniIdManager::DecodeMethodId", "pointer", ["pointer", "pointer"]], _ZN3art3jni12JniIdManager13DecodeFieldIdEP9_jfieldID: ["art::jni::JniIdManager::DecodeFieldId", "pointer", ["pointer", "pointer"]], _ZN3art11interpreter18GetNterpEntryPointEv: ["art::interpreter::GetNterpEntryPoint", "pointer", []], _ZN3art7Monitor17TranslateLocationEPNS_9ArtMethodEjPPKcPi: ["art::Monitor::TranslateLocation", "void", ["pointer", "uint32", "pointer", "pointer"]] }, variables: { _ZN3art3Dbg9gRegistryE: function(u) {
      this.isJdwpStarted = () => !u.readPointer().isNull();
    }, _ZN3art3Dbg15gDebuggerActiveE: function(u) {
      this.isDebuggerActive = () => !!u.readU8();
    }, _ZN3art15gUseUserfaultfdE: function(u) {
      this.isUserfaultfdGcActive = !!u.readU8();
    } }, optionals: /* @__PURE__ */ new Set(["artInterpreterToCompiledCodeBridge", "_ZN3art9JavaVMExt12AddGlobalRefEPNS_6ThreadENS_6ObjPtrINS_6mirror6ObjectEEE", "_ZN3art9JavaVMExt12AddGlobalRefEPNS_6ThreadEPNS_6mirror6ObjectE", "_ZN3art9JavaVMExt12DecodeGlobalEPv", "_ZN3art9JavaVMExt12DecodeGlobalEPNS_6ThreadEPv", "_ZNK3art6Thread19DecodeGlobalJObjectEP8_jobject", "_ZNK3art6Thread13DecodeJObjectEP8_jobject", "_ZN3art10ThreadList10SuspendAllEPKcb", "_ZN3art10ThreadList10SuspendAllEv", "_ZN3art11ClassLinker12VisitClassesEPNS_12ClassVisitorE", "_ZN3art11ClassLinker12VisitClassesEPFbPNS_6mirror5ClassEPvES4_", "_ZNK3art11ClassLinker17VisitClassLoadersEPNS_18ClassLoaderVisitorE", "_ZN3art6mirror6Object5CloneEPNS_6ThreadE", "_ZN3art6mirror6Object5CloneEPNS_6ThreadEm", "_ZN3art6mirror6Object5CloneEPNS_6ThreadEj", "_ZN3art7Runtime22CreateCalleeSaveMethodEv", "_ZN3art22IndirectReferenceTable3AddEjPNS_6mirror6ObjectE", "_ZN3art22IndirectReferenceTable3AddENS_15IRTSegmentStateENS_6ObjPtrINS_6mirror6ObjectEEE", "_ZN3art2gc4Heap12VisitObjectsEPFvPNS_6mirror6ObjectEPvES5_", "_ZN3art2gc4Heap12GetInstancesERNS_24VariableSizedHandleScopeENS_6HandleINS_6mirror5ClassEEEiRNSt3__16vectorINS4_INS5_6ObjectEEENS8_9allocatorISB_EEEE", "_ZN3art2gc4Heap12GetInstancesERNS_24VariableSizedHandleScopeENS_6HandleINS_6mirror5ClassEEEbiRNSt3__16vectorINS4_INS5_6ObjectEEENS8_9allocatorISB_EEEE", "_ZN3art12StackVisitorC2EPNS_6ThreadEPNS_7ContextENS0_13StackWalkKindEjb", "_ZN3art12StackVisitorC2EPNS_6ThreadEPNS_7ContextENS0_13StackWalkKindEmb", "_ZN3art12StackVisitor9WalkStackILNS0_16CountTransitionsE0EEEvb", "_ZNK3art12StackVisitor9GetMethodEv", "_ZNK3art12StackVisitor16DescribeLocationEv", "_ZNK3art12StackVisitor24GetCurrentQuickFrameInfoEv", "_ZN3art7Context6CreateEv", "_ZN3art6Thread18GetLongJumpContextEv", "_ZN3art6mirror5Class13GetDescriptorEPNSt3__112basic_stringIcNS2_11char_traitsIcEENS2_9allocatorIcEEEE", "_ZN3art6mirror5Class11GetLocationEv", "_ZN3art9ArtMethod12PrettyMethodEb", "_ZN3art12PrettyMethodEPNS_9ArtMethodEb", "_ZN3art3Dbg13ConfigureJdwpERKNS_4JDWP11JdwpOptionsE", "_ZN3art31InternalDebuggerControlCallback13StartDebuggerEv", "_ZN3art3Dbg15gDebuggerActiveE", "_ZN3art15gUseUserfaultfdE", "_ZN3art15instrumentation15Instrumentation20EnableDeoptimizationEv", "_ZN3art15instrumentation15Instrumentation20DeoptimizeEverythingEPKc", "_ZN3art15instrumentation15Instrumentation20DeoptimizeEverythingEv", "_ZN3art7Runtime19DeoptimizeBootImageEv", "_ZN3art15instrumentation15Instrumentation10DeoptimizeEPNS_9ArtMethodE", "_ZN3art15instrumentation15Instrumentation13IsDeoptimizedEPNS_9ArtMethodE", "_ZN3art3Dbg9StartJdwpEv", "_ZN3art3Dbg8GoActiveEv", "_ZN3art3Dbg21RequestDeoptimizationERKNS_21DeoptimizationRequestE", "_ZN3art3Dbg20ManageDeoptimizationEv", "_ZN3art3Dbg9gRegistryE", "_ZN3art3jni12JniIdManager14DecodeMethodIdEP10_jmethodID", "_ZN3art3jni12JniIdManager13DecodeFieldIdEP9_jfieldID", "_ZN3art11interpreter18GetNterpEntryPointEv", "_ZN3art7Monitor17TranslateLocationEPNS_9ArtMethodEjPPKcPi"]) } : { functions: { _Z20dvmDecodeIndirectRefP6ThreadP8_jobject: ["dvmDecodeIndirectRef", "pointer", ["pointer", "pointer"]], _Z15dvmUseJNIBridgeP6MethodPv: ["dvmUseJNIBridge", "void", ["pointer", "pointer"]], _Z20dvmHeapSourceGetBasev: ["dvmHeapSourceGetBase", "pointer", []], _Z21dvmHeapSourceGetLimitv: ["dvmHeapSourceGetLimit", "pointer", []], _Z16dvmIsValidObjectPK6Object: ["dvmIsValidObject", "uint8", ["pointer"]], JNI_GetCreatedJavaVMs: ["JNI_GetCreatedJavaVMs", "int", ["pointer", "int", "pointer"]] }, variables: { gDvmJni: function(u) {
      this.gDvmJni = u;
    }, gDvm: function(u) {
      this.gDvm = u;
    } } }, { functions: s = {}, variables: l = {}, optionals: a = /* @__PURE__ */ new Set() } = i, c = [];
    for (let [u, _] of Object.entries(s)) {
      let h = o.find(u);
      h !== null ? typeof _ == "function" ? _.call(o, h) : o[_[0]] = new NativeFunction(h, _[1], _[2], W) : a.has(u) || c.push(u);
    }
    for (let [u, _] of Object.entries(l)) {
      let h = o.find(u);
      h !== null ? _.call(o, h) : a.has(u) || c.push(u);
    }
    if (c.length > 0) throw new Error("Java API only partially available; please file a bug. Missing: " + c.join(", "));
    let d = Memory.alloc(S), p = Memory.alloc(Ca);
    if (he("JNI_GetCreatedJavaVMs", o.JNI_GetCreatedJavaVMs(d, 1, p)), p.readInt() === 0) return null;
    if (o.vm = d.readPointer(), r) {
      let u = X(), _;
      u >= 27 ? _ = 33554432 : u >= 24 ? _ = 16777216 : _ = 0, o.kAccCompileDontBother = _;
      let h = o.vm.add(S).readPointer();
      o.artRuntime = h;
      let g = mo(o), b = g.offset, E = b.instrumentation;
      o.artInstrumentation = E !== null ? h.add(E) : null, $n() >= 36e7 && o.artInstrumentation != null && (o.artInstrumentation = o.artInstrumentation.readPointer()), o.artHeap = h.add(b.heap).readPointer(), o.artThreadList = h.add(b.threadList).readPointer();
      let T = h.add(b.classLinker).readPointer(), O = Pl(h, g).offset, M = T.add(O.quickResolutionTrampoline).readPointer(), j = T.add(O.quickImtConflictTrampoline).readPointer(), N = T.add(O.quickGenericJniTrampoline).readPointer(), I = T.add(O.quickToInterpreterBridgeTrampoline).readPointer();
      o.artClassLinker = { address: T, quickResolutionTrampoline: M, quickImtConflictTrampoline: j, quickGenericJniTrampoline: N, quickToInterpreterBridgeTrampoline: I };
      let v = new Le(o);
      o.artQuickGenericJniTrampoline = Ln(N, v), o.artQuickToInterpreterBridge = Ln(I, v), o.artQuickResolutionTrampoline = Ln(M, v), o["art::JavaVMExt::AddGlobalRef"] === void 0 && (o["art::JavaVMExt::AddGlobalRef"] = Mc(o)), o["art::JavaVMExt::DecodeGlobal"] === void 0 && (o["art::JavaVMExt::DecodeGlobal"] = jc(o)), o["art::ArtMethod::PrettyMethod"] === void 0 && (o["art::ArtMethod::PrettyMethod"] = o["art::ArtMethod::PrettyMethodNullSafe"]), o["art::interpreter::GetNterpEntryPoint"] !== void 0 ? o.artNterpEntryPoint = o["art::interpreter::GetNterpEntryPoint"]() : o.artNterpEntryPoint = o.find("ExecuteNterpImpl"), re = tc(o, v), Fc(o);
      let k = null;
      Object.defineProperty(o, "jvmti", { get() {
        return k === null && (k = [bl(v, this.artRuntime)]), k[0];
      } });
    }
    let f = e.enumerateImports().filter((u) => u.name.indexOf("_Z") === 0).reduce((u, _) => (u[_.name] = _.address, u), {});
    return o.$new = new NativeFunction(f._Znwm || f._Znwj, "pointer", ["ulong"], W), o.$delete = new NativeFunction(f._ZdlPv, "void", ["pointer"], W), bo = r ? zn : Bn, o;
  }
  function bl(t8, e) {
    let n = null;
    return t8.perform(() => {
      let r = V().find("_ZN3art7Runtime18EnsurePluginLoadedEPKcPNSt3__112basic_stringIcNS3_11char_traitsIcEENS3_9allocatorIcEEEE");
      if (r === null) return;
      let o = new NativeFunction(r, "bool", ["pointer", "pointer", "pointer"]), i = Memory.alloc(S);
      if (!yl(() => o(e, Memory.allocUtf8String("libopenjdkjvmti.so"), i))) return;
      let l = wt.v1_2 | 1073741824, a = t8.tryGetEnvHandle(l);
      if (a === null) return;
      n = new Me(a, t8);
      let c = Memory.alloc(8);
      c.writeU64(It.canTagObjects), n.addCapabilities(c) !== 0 && (n = null);
    }), n;
  }
  function yl(t8) {
    let e = null, n = new NativeCallback(() => {
    }, "void", ["pointer"]), r = Interceptor.attach(Process.getModuleByName("libdl.so").getExportByName("dlsym"), { onEnter(o) {
      this.isPluginInitializer = o[1].readCString() === "ArtPlugin_Initialize";
    }, onLeave() {
      this.isPluginInitializer && (e = Process.getModuleByName("libopenjdkjvmti.so").findExportByName("_ZN12openjdkjvmti12DeoptManager11FinishSetupEv"), e !== null && Interceptor.replace(e, n));
    } });
    try {
      return t8();
    } finally {
      r.detach(), e !== null && Interceptor.revert(e), Interceptor.flush();
    }
  }
  function El(t8, e) {
    V().flavor === "art" && (t8.getMethodId(e, "hashCode", "()I"), t8.exceptionClear());
  }
  function vl(t8) {
    return { offset: S === 4 ? { globalsLock: 32, globals: 72 } : { globalsLock: 64, globals: 112 } };
  }
  function Sl(t8) {
    let e = t8.vm, n = t8.artRuntime, r = S === 4 ? 200 : 384, o = r + 100 * S, i = X(), s = go(), { isApiLevel34OrApexEquivalent: l } = t8, a = null;
    for (let d = r; d !== o; d += S) if (n.add(d).readPointer().equals(e)) {
      let f, u = null;
      i >= 33 || s === "Tiramisu" || l ? (f = [d - 4 * S], u = d - S) : i >= 30 || s === "R" ? (f = [d - 3 * S, d - 4 * S], u = d - S) : i >= 29 ? f = [d - 2 * S] : i >= 27 ? f = [d - ut - 3 * S] : f = [d - ut - 2 * S];
      for (let _ of f) {
        let h = _ - S, g = h - S, b;
        l ? b = g - 9 * S : i >= 24 ? b = g - 8 * S : i >= 23 ? b = g - 7 * S : b = g - 4 * S;
        let E = { offset: { heap: b, threadList: g, internTable: h, classLinker: _, jniIdManager: u } };
        if (Eo(n, E) !== null) {
          a = E;
          break;
        }
      }
      break;
    }
    if (a === null) throw new Error("Unable to determine Runtime field offsets");
    let c = $n() >= 36e7;
    return a.offset.instrumentation = c ? Ll(t8) : Il(t8), a.offset.jniIdsIndirection = Ml(t8), a;
  }
  var wl = { ia32: ro, x64: ro, arm: Cl, arm64: Al };
  function Il(t8) {
    let e = t8["art::Runtime::DeoptimizeBootImage"];
    return e === void 0 ? null : je(e, wl[Process.arch], { limit: 30 });
  }
  function ro(t8) {
    if (t8.mnemonic !== "lea") return null;
    let e = t8.operands[1].value.disp;
    return e < 256 || e > 1024 ? null : e;
  }
  function Cl(t8) {
    if (t8.mnemonic !== "add.w") return null;
    let e = t8.operands;
    if (e.length !== 3) return null;
    let n = e[2];
    return n.type !== "imm" ? null : n.value;
  }
  function Al(t8) {
    if (t8.mnemonic !== "add") return null;
    let e = t8.operands;
    if (e.length !== 3 || e[0].value === "sp" || e[1].value === "sp") return null;
    let n = e[2];
    if (n.type !== "imm") return null;
    let r = n.value.valueOf();
    return r < 256 || r > 1024 ? null : r;
  }
  var Tl = { ia32: oo, x64: oo, arm: xl, arm64: Nl };
  function Ll(t8) {
    let e = t8["art::Runtime::DeoptimizeBootImage"];
    return e === void 0 ? null : je(e, Tl[Process.arch], { limit: 30 });
  }
  function oo(t8) {
    if (t8.mnemonic !== "mov") return null;
    let e = t8.operands;
    if (e[0].value !== "rax") return null;
    let r = e[1];
    if (r.type !== "mem") return null;
    let o = r.value;
    if (o.base !== "rdi") return null;
    let i = o.disp;
    return i < 256 || i > 1024 ? null : i;
  }
  function xl(t8) {
    return null;
  }
  function Nl(t8) {
    if (t8.mnemonic !== "ldr") return null;
    let e = t8.operands;
    if (e[0].value === "x0") return null;
    let n = e[1].value;
    if (n.base !== "x0") return null;
    let r = n.disp;
    return r < 256 || r > 1024 ? null : r;
  }
  var kl = { ia32: io, x64: io, arm: jl, arm64: Ol };
  function Ml(t8) {
    let e = t8.find("_ZN3art7Runtime12SetJniIdTypeENS_9JniIdTypeE");
    if (e === null) return null;
    let n = je(e, kl[Process.arch], { limit: 20 });
    if (n === null) throw new Error("Unable to determine Runtime.jni_ids_indirection_ offset");
    return n;
  }
  function io(t8) {
    return t8.mnemonic === "cmp" ? t8.operands[0].value.disp : null;
  }
  function jl(t8) {
    return t8.mnemonic === "ldr.w" ? t8.operands[1].value.disp : null;
  }
  function Ol(t8, e) {
    if (e === null) return null;
    let { mnemonic: n } = t8, { mnemonic: r } = e;
    return n === "cmp" && r === "ldr" || n === "bl" && r === "str" ? e.operands[1].value.disp : null;
  }
  function Rl() {
    let e = { "4-21": 136, "4-22": 136, "4-23": 172, "4-24": 196, "4-25": 196, "4-26": 196, "4-27": 196, "4-28": 212, "4-29": 172, "4-30": 180, "4-31": 180, "8-21": 224, "8-22": 224, "8-23": 296, "8-24": 344, "8-25": 344, "8-26": 352, "8-27": 352, "8-28": 392, "8-29": 328, "8-30": 336, "8-31": 336 }[`${S}-${X()}`];
    if (e === void 0) throw new Error("Unable to determine Instrumentation field offsets");
    return { offset: { forcedInterpretOnly: 4, deoptimizationEnabled: e } };
  }
  function Pl(t8, e) {
    let n = Eo(t8, e);
    if (n === null) throw new Error("Unable to determine ClassLinker field offsets");
    return n;
  }
  function Eo(t8, e) {
    if (Cn !== null) return Cn;
    let { classLinker: n, internTable: r } = e.offset, o = t8.add(n).readPointer(), i = t8.add(r).readPointer(), s = S === 4 ? 100 : 200, l = s + 100 * S, a = X(), c = null;
    for (let d = s; d !== l; d += S) if (o.add(d).readPointer().equals(i)) {
      let f;
      a >= 30 || go() === "R" ? f = 6 : a >= 29 ? f = 4 : a >= 23 ? f = 3 : f = 5;
      let u = d + f * S, _;
      a >= 23 ? _ = u - 2 * S : _ = u - 3 * S, c = { offset: { quickResolutionTrampoline: _, quickImtConflictTrampoline: u - S, quickGenericJniTrampoline: u, quickToInterpreterBridgeTrampoline: u + S } };
      break;
    }
    return c !== null && (Cn = c), c;
  }
  function Zn(t8) {
    let n = null;
    return t8.perform((r) => {
      let o = Ut(t8), i = be(t8), s = { artArrayLengthSize: 4, artArrayEntrySize: o.size, artArrayMax: 50 }, l = { artArrayLengthSize: S, artArrayEntrySize: i.size, artArrayMax: 100 }, a = (f, u, _) => {
        let h = f.add(u).readPointer();
        if (h.isNull()) return null;
        let g = _ === 4 ? h.readU32() : h.readU64().valueOf();
        return g <= 0 ? null : { length: g, data: h.add(_) };
      }, c = (f, u, _, h) => {
        try {
          let g = a(f, u, h.artArrayLengthSize);
          if (g === null) return false;
          let b = Math.min(g.length, h.artArrayMax);
          for (let E = 0; E !== b; E++) if (g.data.add(E * h.artArrayEntrySize).equals(_)) return true;
        } catch {
        }
        return false;
      }, d = r.findClass("java/lang/Thread"), p = r.newGlobalRef(d);
      try {
        let f;
        ye(t8, r, (N) => {
          f = V()["art::JavaVMExt::DecodeGlobal"](t8, N, p);
        });
        let u = lo(r.getFieldId(p, "name", "Ljava/lang/String;")), _ = lo(r.getStaticFieldId(p, "MAX_PRIORITY", "I")), h = -1, g = -1;
        for (let N = 0; N !== 256; N += 4) h === -1 && c(f, N, _, s) && (h = N), g === -1 && c(f, N, u, s) && (g = N);
        if (g === -1 || h === -1) throw new Error("Unable to find fields in java/lang/Thread; please file a bug");
        let b = g !== h ? h : 0, E = g, x = -1, T = er(r.getMethodId(p, "getName", "()Ljava/lang/String;"));
        for (let N = 0; N !== 256; N += 4) x === -1 && c(f, N, T, l) && (x = N);
        if (x === -1) throw new Error("Unable to find methods in java/lang/Thread; please file a bug");
        let O = -1, j = a(f, x, l.artArrayLengthSize).length;
        for (let N = x; N !== 256; N += 4) if (f.add(N).readU16() === j) {
          O = N;
          break;
        }
        if (O === -1) throw new Error("Unable to find copied methods in java/lang/Thread; please file a bug");
        n = { offset: { ifields: E, methods: x, sfields: b, copiedMethodsOffset: O } };
      } finally {
        r.deleteLocalRef(d), r.deleteGlobalRef(p);
      }
    }), n;
  }
  function Fl(t8) {
    let e = V(), n;
    return t8.perform((r) => {
      let o = r.findClass("android/os/Process"), i = er(r.getStaticMethodId(o, "getElapsedCpuTime", "()J"));
      r.deleteLocalRef(o);
      let s = Process.getModuleByName("libandroid_runtime.so"), l = s.base, a = l.add(s.size), c = X(), d = c <= 21 ? 8 : S, p = Na | ka | Ma | kt, f = ~(ho | Da | Fa | Mn) >>> 0, u = null, _ = null, h = 2;
      for (let E = 0; E !== 64 && h !== 0; E += 4) {
        let x = i.add(E);
        if (u === null) {
          let T = x.readPointer();
          T.compare(l) >= 0 && T.compare(a) < 0 && (u = E, h--);
        }
        _ === null && (x.readU32() & f) === p && (_ = E, h--);
      }
      if (h !== 0) throw new Error("Unable to determine ArtMethod field offsets");
      let g = u + d;
      n = { size: c <= 21 ? g + 32 : g + S, offset: { jniCode: u, quickCode: g, accessFlags: _ } }, "artInterpreterToCompiledCodeBridge" in e && (n.offset.interpreterCode = u - d);
    }), n;
  }
  function Ut(t8) {
    let e = X();
    return e >= 23 ? { size: 16, offset: { accessFlags: 4 } } : e >= 21 ? { size: 24, offset: { accessFlags: 12 } } : null;
  }
  function Dl(t8) {
    let e = X(), n;
    return t8.perform((r) => {
      let o = zt(r), i = r.handle, s = null, l = null, a = null, c = null, d = null, p = null;
      for (let f = 144; f !== 256; f += S) if (o.add(f).readPointer().equals(i)) {
        l = f - 6 * S, d = f - 4 * S, p = f + 2 * S, e <= 22 && (l -= S, s = l - S - 9 * 8 - 3 * 4, a = f + 6 * S, d -= S, p -= S), c = f + 9 * S, e <= 22 && (c += 2 * S + 4, S === 8 && (c += 4)), e >= 23 && (c += S);
        break;
      }
      if (c === null) throw new Error("Unable to determine ArtThread field offsets");
      n = { offset: { isExceptionReportedToInstrumentation: s, exception: l, throwLocation: a, topHandleScope: c, managedStack: d, self: p } };
    }), n;
  }
  function Ul() {
    return X() >= 23 ? { offset: { topQuickFrame: 0, link: S } } : { offset: { topQuickFrame: 2 * S, link: 0 } };
  }
  var zl = { ia32: so, x64: so, arm: Bl, arm64: Vl };
  function Ln(t8, e) {
    let n;
    return e.perform((r) => {
      let o = zt(r), i = zl[Process.arch], s = Instruction.parse(t8), l = i(s);
      l !== null ? n = o.add(l).readPointer() : n = t8;
    }), n;
  }
  function so(t8) {
    return t8.mnemonic === "jmp" ? t8.operands[0].value.disp : null;
  }
  function Bl(t8) {
    return t8.mnemonic === "ldr.w" ? t8.operands[1].value.disp : null;
  }
  function Vl(t8) {
    return t8.mnemonic === "ldr" ? t8.operands[1].value.disp : null;
  }
  function zt(t8) {
    return t8.handle.add(S).readPointer();
  }
  function Jl() {
    return qn("ro.build.version.release");
  }
  function Gl() {
    return qn("ro.build.version.codename");
  }
  function $l() {
    return parseInt(qn("ro.build.version.sdk"), 10);
  }
  function Hl() {
    try {
      let t8 = File.readAllText("/proc/self/mountinfo"), e = null, n = /* @__PURE__ */ new Map();
      for (let o of t8.trimEnd().split(`
`)) {
        let i = o.split(" "), s = i[4];
        if (!s.startsWith("/apex/com.android.art")) continue;
        let l = i[10];
        s.includes("@") ? n.set(l, s.split("@")[1]) : e = l;
      }
      let r = n.get(e);
      return r !== void 0 ? parseInt(r) : ao();
    } catch {
      return ao();
    }
  }
  function ao() {
    return X() * 1e7;
  }
  var xn = null;
  var Zl = 92;
  function qn(t8) {
    xn === null && (xn = new NativeFunction(Process.getModuleByName("libc.so").getExportByName("__system_property_get"), "int", ["pointer", "pointer"], W));
    let e = Memory.alloc(Zl);
    return xn(Memory.allocUtf8String(t8), e), e.readUtf8String();
  }
  function ye(t8, e, n) {
    let r = fl(t8, e), o = zt(e).toString();
    if (lt[o] = n, r(e.handle), lt[o] !== void 0) throw delete lt[o], new Error("Unable to perform state transition; please file a bug");
  }
  function ql(t8, e) {
    let n = new NativeCallback(Wl, "void", ["pointer"]);
    return wo(t8, e, n);
  }
  function Wl(t8) {
    let e = t8.toString(), n = lt[e];
    delete lt[e], n(t8);
  }
  function Wn(t8) {
    let e = V(), n = e.artThreadList;
    e["art::ThreadList::SuspendAll"](n, Memory.allocUtf8String("frida"), false ? 1 : 0);
    try {
      t8();
    } finally {
      e["art::ThreadList::ResumeAll"](n);
    }
  }
  var Rn = class {
    constructor(e) {
      let n = Memory.alloc(4 * S), r = n.add(S);
      n.writePointer(r);
      let o = new NativeCallback((i, s) => e(s) === true ? 1 : 0, "bool", ["pointer", "pointer"]);
      r.add(2 * S).writePointer(o), this.handle = n, this._onVisit = o;
    }
  };
  function Kn(t8) {
    return V()["art::ClassLinker::VisitClasses"] instanceof NativeFunction ? new Rn(t8) : new NativeCallback((n) => t8(n) === true ? 1 : 0, "bool", ["pointer", "pointer"]);
  }
  var Pn = class {
    constructor(e) {
      let n = Memory.alloc(4 * S), r = n.add(S);
      n.writePointer(r);
      let o = new NativeCallback((i, s) => {
        e(s);
      }, "void", ["pointer", "pointer"]);
      r.add(2 * S).writePointer(o), this.handle = n, this._onVisit = o;
    }
  };
  function Qn(t8) {
    return new Pn(t8);
  }
  var Kl = { "include-inlined-frames": 0, "skip-inlined-frames": 1 };
  var Fn = class {
    constructor(e, n, r, o = 0, i = true) {
      let s = V(), l = 512, a = 3 * S, c = Memory.alloc(l + a);
      s["art::StackVisitor::StackVisitor"](c, e, n, Kl[r], o, i ? 1 : 0);
      let d = c.add(l);
      c.writePointer(d);
      let p = new NativeCallback(this._visitFrame.bind(this), "bool", ["pointer"]);
      d.add(2 * S).writePointer(p), this.handle = c, this._onVisitFrame = p;
      let f = c.add(S === 4 ? 12 : 24);
      this._curShadowFrame = f, this._curQuickFrame = f.add(S), this._curQuickFramePc = f.add(2 * S), this._curOatQuickMethodHeader = f.add(3 * S), this._getMethodImpl = s["art::StackVisitor::GetMethod"], this._descLocImpl = s["art::StackVisitor::DescribeLocation"], this._getCQFIImpl = s["art::StackVisitor::GetCurrentQuickFrameInfo"];
    }
    walkStack(e = false) {
      V()["art::StackVisitor::WalkStack"](this.handle, e ? 1 : 0);
    }
    _visitFrame() {
      return this.visitFrame() ? 1 : 0;
    }
    visitFrame() {
      throw new Error("Subclass must implement visitFrame");
    }
    getMethod() {
      let e = this._getMethodImpl(this.handle);
      return e.isNull() ? null : new jt(e);
    }
    getCurrentQuickFramePc() {
      return this._curQuickFramePc.readPointer();
    }
    getCurrentQuickFrame() {
      return this._curQuickFrame.readPointer();
    }
    getCurrentShadowFrame() {
      return this._curShadowFrame.readPointer();
    }
    describeLocation() {
      let e = new Pt();
      return this._descLocImpl(e, this.handle), e.disposeToString();
    }
    getCurrentOatQuickMethodHeader() {
      return this._curOatQuickMethodHeader.readPointer();
    }
    getCurrentQuickFrameInfo() {
      return this._getCQFIImpl(this.handle);
    }
  };
  var jt = class {
    constructor(e) {
      this.handle = e;
    }
    prettyMethod(e = true) {
      let n = new Pt();
      return V()["art::ArtMethod::PrettyMethod"](n, this.handle, e ? 1 : 0), n.disposeToString();
    }
    toString() {
      return `ArtMethod(handle=${this.handle})`;
    }
  };
  function Ql(t8) {
    return function(e) {
      let n = Memory.alloc(12);
      return hl(t8)(n, e), { frameSizeInBytes: n.readU32(), coreSpillMask: n.add(4).readU32(), fpSpillMask: n.add(8).readU32() };
    };
  }
  function Yl(t8) {
    let e = NULL;
    switch (Process.arch) {
      case "ia32":
        e = Ke(32, (n) => {
          n.putMovRegRegOffsetPtr("ecx", "esp", 4), n.putMovRegRegOffsetPtr("edx", "esp", 8), n.putCallAddressWithArguments(t8, ["ecx", "edx"]), n.putMovRegReg("esp", "ebp"), n.putPopReg("ebp"), n.putRet();
        });
        break;
      case "x64":
        e = Ke(32, (n) => {
          n.putPushReg("rdi"), n.putCallAddressWithArguments(t8, ["rsi"]), n.putPopReg("rdi"), n.putMovRegPtrReg("rdi", "rax"), n.putMovRegOffsetPtrReg("rdi", 8, "edx"), n.putRet();
        });
        break;
      case "arm":
        e = Ke(16, (n) => {
          n.putCallAddressWithArguments(t8, ["r0", "r1"]), n.putPopRegs(["r0", "lr"]), n.putMovRegReg("pc", "lr");
        });
        break;
      case "arm64":
        e = Ke(64, (n) => {
          n.putPushRegReg("x0", "lr"), n.putCallAddressWithArguments(t8, ["x1"]), n.putPopRegReg("x2", "lr"), n.putStrRegRegOffset("x0", "x2", 0), n.putStrRegRegOffset("w1", "x2", 8), n.putRet();
        });
        break;
    }
    return new NativeFunction(e, "void", ["pointer", "pointer"], W);
  }
  var Xl = { ia32: globalThis.X86Relocator, x64: globalThis.X86Relocator, arm: globalThis.ThumbRelocator, arm64: globalThis.Arm64Relocator };
  var Dn = { ia32: globalThis.X86Writer, x64: globalThis.X86Writer, arm: globalThis.ThumbWriter, arm64: globalThis.Arm64Writer };
  function Ke(t8, e) {
    An === null && (An = Memory.alloc(Process.pageSize));
    let n = An.add(eo), r = Process.arch, o = Dn[r];
    return Memory.patchCode(n, t8, (i) => {
      let s = new o(i, { pc: n });
      if (e(s), s.flush(), s.offset > t8) throw new Error(`Wrote ${s.offset}, exceeding maximum of ${t8}`);
    }), eo += t8, r === "arm" ? n.or(1) : n;
  }
  function ec(t8, e) {
    nc(e), ac(e);
  }
  function tc(t8, e) {
    let n = Qe(e).offset, r = pl().offset, o = `
#include <gum/guminterceptor.h>

extern GMutex lock;
extern GHashTable * methods;
extern GHashTable * replacements;
extern gpointer last_seen_art_method;

extern gpointer get_oat_quick_method_header_impl (gpointer method, gpointer pc);

void
init (void)
{
  g_mutex_init (&lock);
  methods = g_hash_table_new_full (NULL, NULL, NULL, NULL);
  replacements = g_hash_table_new_full (NULL, NULL, NULL, NULL);
}

void
finalize (void)
{
  g_hash_table_unref (replacements);
  g_hash_table_unref (methods);
  g_mutex_clear (&lock);
}

gboolean
is_replacement_method (gpointer method)
{
  gboolean is_replacement;

  g_mutex_lock (&lock);

  is_replacement = g_hash_table_contains (replacements, method);

  g_mutex_unlock (&lock);

  return is_replacement;
}

gpointer
get_replacement_method (gpointer original_method)
{
  gpointer replacement_method;

  g_mutex_lock (&lock);

  replacement_method = g_hash_table_lookup (methods, original_method);

  g_mutex_unlock (&lock);

  return replacement_method;
}

void
set_replacement_method (gpointer original_method,
                        gpointer replacement_method)
{
  g_mutex_lock (&lock);

  g_hash_table_insert (methods, original_method, replacement_method);
  g_hash_table_insert (replacements, replacement_method, original_method);

  g_mutex_unlock (&lock);
}

void
synchronize_replacement_methods (guint quick_code_offset,
                                 void * nterp_entrypoint,
                                 void * quick_to_interpreter_bridge)
{
  GHashTableIter iter;
  gpointer hooked_method, replacement_method;

  g_mutex_lock (&lock);

  g_hash_table_iter_init (&iter, methods);
  while (g_hash_table_iter_next (&iter, &hooked_method, &replacement_method))
  {
    void ** quick_code;

    *((uint32_t *) replacement_method) = *((uint32_t *) hooked_method);

    quick_code = hooked_method + quick_code_offset;
    if (*quick_code == nterp_entrypoint)
      *quick_code = quick_to_interpreter_bridge;
  }

  g_mutex_unlock (&lock);
}

void
delete_replacement_method (gpointer original_method)
{
  gpointer replacement_method;

  g_mutex_lock (&lock);

  replacement_method = g_hash_table_lookup (methods, original_method);
  if (replacement_method != NULL)
  {
    g_hash_table_remove (methods, original_method);
    g_hash_table_remove (replacements, replacement_method);
  }

  g_mutex_unlock (&lock);
}

gpointer
translate_method (gpointer method)
{
  gpointer translated_method;

  g_mutex_lock (&lock);

  translated_method = g_hash_table_lookup (replacements, method);

  g_mutex_unlock (&lock);

  return (translated_method != NULL) ? translated_method : method;
}

gpointer
find_replacement_method_from_quick_code (gpointer method,
                                         gpointer thread)
{
  gpointer replacement_method;
  gpointer managed_stack;
  gpointer top_quick_frame;
  gpointer link_managed_stack;
  gpointer * link_top_quick_frame;

  replacement_method = get_replacement_method (method);
  if (replacement_method == NULL)
    return NULL;

  /*
   * Stack check.
   *
   * Return NULL to indicate that the original method should be invoked, otherwise
   * return a pointer to the replacement ArtMethod.
   *
   * If the caller is our own JNI replacement stub, then a stack transition must
   * have been pushed onto the current thread's linked list.
   *
   * Therefore, we invoke the original method if the following conditions are met:
   *   1- The current managed stack is empty.
   *   2- The ArtMethod * inside the linked managed stack's top quick frame is the
   *      same as our replacement.
   */
  managed_stack = thread + ${n.managedStack};
  top_quick_frame = *((gpointer *) (managed_stack + ${r.topQuickFrame}));
  if (top_quick_frame != NULL)
    return replacement_method;

  link_managed_stack = *((gpointer *) (managed_stack + ${r.link}));
  if (link_managed_stack == NULL)
    return replacement_method;

  link_top_quick_frame = GSIZE_TO_POINTER (*((gsize *) (link_managed_stack + ${r.topQuickFrame})) & ~((gsize) 1));
  if (link_top_quick_frame == NULL || *link_top_quick_frame != replacement_method)
    return replacement_method;

  return NULL;
}

void
on_interpreter_do_call (GumInvocationContext * ic)
{
  gpointer method, replacement_method;

  method = gum_invocation_context_get_nth_argument (ic, 0);

  replacement_method = get_replacement_method (method);
  if (replacement_method != NULL)
    gum_invocation_context_replace_nth_argument (ic, 0, replacement_method);
}

gpointer
on_art_method_get_oat_quick_method_header (gpointer method,
                                           gpointer pc)
{
  if (is_replacement_method (method))
    return NULL;

  return get_oat_quick_method_header_impl (method, pc);
}

void
on_art_method_pretty_method (GumInvocationContext * ic)
{
  const guint this_arg_index = ${Process.arch === "arm64" ? 0 : 1};
  gpointer method;

  method = gum_invocation_context_get_nth_argument (ic, this_arg_index);
  if (method == NULL)
    gum_invocation_context_replace_nth_argument (ic, this_arg_index, last_seen_art_method);
  else
    last_seen_art_method = method;
}

void
on_leave_gc_concurrent_copying_copying_phase (GumInvocationContext * ic)
{
  GHashTableIter iter;
  gpointer hooked_method, replacement_method;

  g_mutex_lock (&lock);

  g_hash_table_iter_init (&iter, methods);
  while (g_hash_table_iter_next (&iter, &hooked_method, &replacement_method))
    *((uint32_t *) replacement_method) = *((uint32_t *) hooked_method);

  g_mutex_unlock (&lock);
}
`, i = 8, s = S, l = S, a = S, d = Memory.alloc(i + s + l + a), p = d.add(i), f = p.add(s), u = f.add(l), _ = t8.find(S === 4 ? "_ZN3art9ArtMethod23GetOatQuickMethodHeaderEj" : "_ZN3art9ArtMethod23GetOatQuickMethodHeaderEm"), h = new CModule(o, { lock: d, methods: p, replacements: f, last_seen_art_method: u, get_oat_quick_method_header_impl: _ ?? ptr("0xdeadbeef") }), g = { exceptions: "propagate", scheduling: "exclusive" };
    return { handle: h, replacedMethods: { isReplacement: new NativeFunction(h.is_replacement_method, "bool", ["pointer"], g), get: new NativeFunction(h.get_replacement_method, "pointer", ["pointer"], g), set: new NativeFunction(h.set_replacement_method, "void", ["pointer", "pointer"], g), synchronize: new NativeFunction(h.synchronize_replacement_methods, "void", ["uint", "pointer", "pointer"], g), delete: new NativeFunction(h.delete_replacement_method, "void", ["pointer"], g), translate: new NativeFunction(h.translate_method, "pointer", ["pointer"], g), findReplacementFromQuickCode: h.find_replacement_method_from_quick_code }, getOatQuickMethodHeaderImpl: _, hooks: { Interpreter: { doCall: h.on_interpreter_do_call }, ArtMethod: { getOatQuickMethodHeader: h.on_art_method_get_oat_quick_method_header, prettyMethod: h.on_art_method_pretty_method }, Gc: { copyingPhase: { onLeave: h.on_leave_gc_concurrent_copying_copying_phase }, runFlip: { onEnter: h.on_leave_gc_concurrent_copying_copying_phase } } } };
  }
  function nc(t8) {
    no || (no = true, rc(t8), oc(), ic(), sc());
  }
  function rc(t8) {
    let e = V();
    [e.artQuickGenericJniTrampoline, e.artQuickToInterpreterBridge, e.artQuickResolutionTrampoline].forEach((r) => {
      Memory.protect(r, 32, "rwx");
      let o = new Rt(r);
      o.activate(t8), yo.push(o);
    });
  }
  function oc() {
    let t8 = V(), e = X(), { isApiLevel34OrApexEquivalent: n } = t8, r;
    if (e <= 22) r = /^_ZN3art11interpreter6DoCallILb[0-1]ELb[0-1]EEEbPNS_6mirror9ArtMethodEPNS_6ThreadERNS_11ShadowFrameEPKNS_11InstructionEtPNS_6JValueE$/;
    else if (e <= 33 && !n) r = /^_ZN3art11interpreter6DoCallILb[0-1]ELb[0-1]EEEbPNS_9ArtMethodEPNS_6ThreadERNS_11ShadowFrameEPKNS_11InstructionEtPNS_6JValueE$/;
    else if (n) r = /^_ZN3art11interpreter6DoCallILb[0-1]EEEbPNS_9ArtMethodEPNS_6ThreadERNS_11ShadowFrameEPKNS_11InstructionEtbPNS_6JValueE$/;
    else throw new Error("Unable to find method invocation in ART; please file a bug");
    let o = t8.module, i = [...o.enumerateExports(), ...o.enumerateSymbols()].filter((s) => r.test(s.name));
    if (i.length === 0) throw new Error("Unable to find method invocation in ART; please file a bug");
    for (let s of i) Interceptor.attach(s.address, re.hooks.Interpreter.doCall);
  }
  function ic() {
    let t8 = V(), n = t8.module.findSymbolByName("_ZN3art2gc4Heap22CollectGarbageInternalENS0_9collector6GcTypeENS0_7GcCauseEbj");
    if (n === null) return;
    let { artNterpEntryPoint: r, artQuickToInterpreterBridge: o } = t8, i = be(t8.vm).offset.quickCode;
    Interceptor.attach(n, { onLeave() {
      re.replacedMethods.synchronize(i, r, o);
    } });
  }
  function sc() {
    let t8 = [["_ZN3art11ClassLinker26VisiblyInitializedCallback22MarkVisiblyInitializedEPNS_6ThreadE", "e90340f8 : ff0ff0ff"], ["_ZN3art11ClassLinker26VisiblyInitializedCallback29AdjustThreadVisibilityCounterEPNS_6ThreadEl", "7f0f00f9 : 1ffcffff"]], e = V(), n = e.module;
    for (let [r, o] of t8) {
      let i = n.findSymbolByName(r);
      if (i === null) continue;
      let s = Memory.scanSync(i, 8192, o);
      if (s.length === 0) return;
      let { artNterpEntryPoint: l, artQuickToInterpreterBridge: a } = e, c = be(e.vm).offset.quickCode;
      Interceptor.attach(s[0].address, function() {
        re.replacedMethods.synchronize(c, l, a);
      });
      return;
    }
  }
  function ac(t8) {
    if (to) return;
    if (to = true, !cc()) {
      let { getOatQuickMethodHeaderImpl: i } = re;
      if (i === null) return;
      try {
        Interceptor.replace(i, re.hooks.ArtMethod.getOatQuickMethodHeader);
      } catch {
      }
    }
    let e = X(), n = null, r = V();
    e > 28 ? n = r.find("_ZN3art2gc9collector17ConcurrentCopying12CopyingPhaseEv") : e > 22 && (n = r.find("_ZN3art2gc9collector17ConcurrentCopying12MarkingPhaseEv")), n !== null && Interceptor.attach(n, re.hooks.Gc.copyingPhase);
    let o = null;
    o = r.find("_ZN3art6Thread15RunFlipFunctionEPS0_"), o === null && (o = r.find("_ZN3art6Thread15RunFlipFunctionEPS0_b")), o !== null && Interceptor.attach(o, re.hooks.Gc.runFlip);
  }
  var lc = { arm: { signatures: [{ pattern: ["b0 68", "01 30", "0c d0", "1b 98", ":", "c0 ff", "c0 ff", "00 ff", "00 2f"], validateMatch: Nn }, { pattern: ["d8 f8 08 00", "01 30", "0c d0", "1b 98", ":", "f0 ff ff 0f", "ff ff", "00 ff", "00 2f"], validateMatch: Nn }, { pattern: ["b0 68", "01 30", "40 f0 c3 80", "00 25", ":", "c0 ff", "c0 ff", "c0 fb 00 d0", "ff f8"], validateMatch: Nn }], instrument: uc }, arm64: { signatures: [{ pattern: ["0a 40 b9", "1f 05 00 31", "40 01 00 54", "88 39 00 f0", ":", "fc ff ff", "1f fc ff ff", "1f 00 00 ff", "00 00 00 9f"], offset: 1, validateMatch: kn }, { pattern: ["0a 40 b9", "1f 05 00 31", "40 01 00 54", "00 0e 40 f9", ":", "fc ff ff", "1f fc ff ff", "1f 00 00 ff", "00 fc ff ff"], offset: 1, validateMatch: kn }, { pattern: ["0a 40 b9", "1f 05 00 31", "01 34 00 54", "e0 03 1f aa", ":", "fc ff ff", "1f fc ff ff", "1f 00 00 ff", "e0 ff ff ff"], offset: 1, validateMatch: kn }], instrument: pc } };
  function Nn({ address: t8, size: e }) {
    let n = Instruction.parse(t8.or(1)), [r, o] = n.operands, i = o.value.base, s = r.value, l = Instruction.parse(n.next.add(2)), a = ptr(l.operands[0].value), c = l.address.add(l.size), d, p;
    return l.mnemonic === "beq" ? (d = c, p = a) : (d = a, p = c), je(d.or(1), f, { limit: 3 });
    function f(u) {
      let { mnemonic: _ } = u;
      if (!(_ === "ldr" || _ === "ldr.w")) return null;
      let { base: h, disp: g } = u.operands[1].value;
      return h === i && g === 20 ? { methodReg: i, scratchReg: s, target: { whenTrue: a, whenRegularMethod: d, whenRuntimeMethod: p } } : null;
    }
  }
  function kn({ address: t8, size: e }) {
    let [n, r] = Instruction.parse(t8).operands, o = r.value.base, i = "x" + n.value.substring(1), s = Instruction.parse(t8.add(8)), l = ptr(s.operands[0].value), a = t8.add(12), c, d;
    return s.mnemonic === "b.eq" ? (c = a, d = l) : (c = l, d = a), je(c, p, { limit: 3 });
    function p(f) {
      if (f.mnemonic !== "ldr") return null;
      let { base: u, disp: _ } = f.operands[1].value;
      return u === o && _ === 24 ? { methodReg: o, scratchReg: i, target: { whenTrue: l, whenRegularMethod: c, whenRuntimeMethod: d } } : null;
    }
  }
  function cc() {
    if (X() < 31) return false;
    let t8 = lc[Process.arch];
    if (t8 === void 0) return false;
    let e = t8.signatures.map(({ pattern: r, offset: o = 0, validateMatch: i = dc }) => ({ pattern: new MatchPattern(r.join("")), offset: o, validateMatch: i })), n = [];
    for (let { base: r, size: o } of V().module.enumerateRanges("--x")) for (let { pattern: i, offset: s, validateMatch: l } of e) {
      let a = Memory.scanSync(r, o, i).map(({ address: c, size: d }) => ({ address: c.sub(s), size: d + s })).filter((c) => {
        let d = l(c);
        return d === null ? false : (c.validationResult = d, true);
      });
      n.push(...a);
    }
    return n.length === 0 ? false : (n.forEach(t8.instrument), true);
  }
  function dc() {
    return {};
  }
  var Ot = class {
    constructor(e, n, r) {
      this.address = e, this.size = n, this.originalCode = e.readByteArray(n), this.trampoline = r;
    }
    revert() {
      Memory.patchCode(this.address, this.size, (e) => {
        e.writeByteArray(this.originalCode);
      });
    }
  };
  function uc({ address: t8, size: e, validationResult: n }) {
    let { methodReg: r, target: o } = n, i = Memory.alloc(Process.pageSize), s = e;
    Memory.patchCode(i, 256, (l) => {
      let a = new ThumbWriter(l, { pc: i }), c = new ThumbRelocator(t8, a);
      for (let _ = 0; _ !== 2; _++) c.readOne();
      c.writeAll(), c.readOne(), c.skipOne(), a.putBCondLabel("eq", "runtime_or_replacement_method");
      let d = [45, 237, 16, 10];
      a.putBytes(d);
      let p = ["r0", "r1", "r2", "r3"];
      a.putPushRegs(p), a.putCallAddressWithArguments(re.replacedMethods.isReplacement, [r]), a.putCmpRegImm("r0", 0), a.putPopRegs(p);
      let f = [189, 236, 16, 10];
      a.putBytes(f), a.putBCondLabel("ne", "runtime_or_replacement_method"), a.putBLabel("regular_method"), c.readOne();
      let u = c.input.address.equals(o.whenRegularMethod);
      for (a.putLabel(u ? "regular_method" : "runtime_or_replacement_method"), c.writeOne(); s < 10; ) {
        let _ = c.readOne();
        if (_ === 0) {
          s = 10;
          break;
        }
        s = _;
      }
      c.writeAll(), a.putBranchAddress(t8.add(s + 1)), a.putLabel(u ? "runtime_or_replacement_method" : "regular_method"), a.putBranchAddress(o.whenTrue), a.flush();
    }), Hn.push(new Ot(t8, s, i)), Memory.patchCode(t8, s, (l) => {
      let a = new ThumbWriter(l, { pc: t8 });
      a.putLdrRegAddress("pc", i.or(1)), a.flush();
    });
  }
  function pc({ address: t8, size: e, validationResult: n }) {
    let { methodReg: r, scratchReg: o, target: i } = n, s = Memory.alloc(Process.pageSize);
    Memory.patchCode(s, 256, (l) => {
      let a = new Arm64Writer(l, { pc: s }), c = new Arm64Relocator(t8, a);
      for (let _ = 0; _ !== 2; _++) c.readOne();
      c.writeAll(), c.readOne(), c.skipOne(), a.putBCondLabel("eq", "runtime_or_replacement_method");
      let d = ["d0", "d1", "d2", "d3", "d4", "d5", "d6", "d7", "x0", "x1", "x2", "x3", "x4", "x5", "x6", "x7", "x8", "x9", "x10", "x11", "x12", "x13", "x14", "x15", "x16", "x17"], p = d.length;
      for (let _ = 0; _ !== p; _ += 2) a.putPushRegReg(d[_], d[_ + 1]);
      a.putCallAddressWithArguments(re.replacedMethods.isReplacement, [r]), a.putCmpRegReg("x0", "xzr");
      for (let _ = p - 2; _ >= 0; _ -= 2) a.putPopRegReg(d[_], d[_ + 1]);
      a.putBCondLabel("ne", "runtime_or_replacement_method"), a.putBLabel("regular_method"), c.readOne();
      let f = c.input, u = f.address.equals(i.whenRegularMethod);
      a.putLabel(u ? "regular_method" : "runtime_or_replacement_method"), c.writeOne(), a.putBranchAddress(f.next), a.putLabel(u ? "runtime_or_replacement_method" : "regular_method"), a.putBranchAddress(i.whenTrue), a.flush();
    }), Hn.push(new Ot(t8, e, s)), Memory.patchCode(t8, e, (l) => {
      let a = new Arm64Writer(l, { pc: t8 });
      a.putLdrRegAddress(o, s), a.putBrReg(o), a.flush();
    });
  }
  function fc(t8) {
    return new bo(t8);
  }
  function hc(t8) {
    return re.replacedMethods.translate(t8);
  }
  function Yn(t8, e = {}) {
    let { limit: n = 16 } = e, r = t8.getEnv();
    return ct === null && (ct = _c(t8, r)), ct.backtrace(r, n);
  }
  function _c(t8, e) {
    let n = V(), r = Memory.alloc(Process.pointerSize), o = new CModule(`
#include <glib.h>
#include <stdbool.h>
#include <string.h>
#include <gum/gumtls.h>
#include <json-glib/json-glib.h>

typedef struct _ArtBacktrace ArtBacktrace;
typedef struct _ArtStackFrame ArtStackFrame;

typedef struct _ArtStackVisitor ArtStackVisitor;
typedef struct _ArtStackVisitorVTable ArtStackVisitorVTable;

typedef struct _ArtClass ArtClass;
typedef struct _ArtMethod ArtMethod;
typedef struct _ArtThread ArtThread;
typedef struct _ArtContext ArtContext;

typedef struct _JNIEnv JNIEnv;

typedef struct _StdString StdString;
typedef struct _StdTinyString StdTinyString;
typedef struct _StdLargeString StdLargeString;

typedef enum {
  STACK_WALK_INCLUDE_INLINED_FRAMES,
  STACK_WALK_SKIP_INLINED_FRAMES,
} StackWalkKind;

struct _StdTinyString
{
  guint8 unused;
  gchar data[(3 * sizeof (gpointer)) - 1];
};

struct _StdLargeString
{
  gsize capacity;
  gsize size;
  gchar * data;
};

struct _StdString
{
  union
  {
    guint8 flags;
    StdTinyString tiny;
    StdLargeString large;
  };
};

struct _ArtBacktrace
{
  GChecksum * id;
  GArray * frames;
  gchar * frames_json;
};

struct _ArtStackFrame
{
  ArtMethod * method;
  gsize dexpc;
  StdString description;
};

struct _ArtStackVisitorVTable
{
  void (* unused1) (void);
  void (* unused2) (void);
  bool (* visit) (ArtStackVisitor * visitor);
};

struct _ArtStackVisitor
{
  ArtStackVisitorVTable * vtable;

  guint8 padding[512];

  ArtStackVisitorVTable vtable_storage;

  ArtBacktrace * backtrace;
};

struct _ArtMethod
{
  guint32 declaring_class;
  guint32 access_flags;
};

extern GumTlsKey current_backtrace;

extern void (* perform_art_thread_state_transition) (JNIEnv * env);

extern ArtContext * art_make_context (ArtThread * thread);

extern void art_stack_visitor_init (ArtStackVisitor * visitor, ArtThread * thread, void * context, StackWalkKind walk_kind,
    size_t num_frames, bool check_suspended);
extern void art_stack_visitor_walk_stack (ArtStackVisitor * visitor, bool include_transitions);
extern ArtMethod * art_stack_visitor_get_method (ArtStackVisitor * visitor);
extern void art_stack_visitor_describe_location (StdString * description, ArtStackVisitor * visitor);
extern ArtMethod * translate_method (ArtMethod * method);
extern void translate_location (ArtMethod * method, guint32 pc, const gchar ** source_file, gint32 * line_number);
extern void get_class_location (StdString * result, ArtClass * klass);
extern void cxx_delete (void * mem);
extern unsigned long strtoul (const char * str, char ** endptr, int base);

static bool visit_frame (ArtStackVisitor * visitor);
static void art_stack_frame_destroy (ArtStackFrame * frame);

static void append_jni_type_name (GString * s, const gchar * name, gsize length);

static void std_string_destroy (StdString * str);
static gchar * std_string_get_data (StdString * str);

void
init (void)
{
  current_backtrace = gum_tls_key_new ();
}

void
finalize (void)
{
  gum_tls_key_free (current_backtrace);
}

ArtBacktrace *
_create (JNIEnv * env,
         guint limit)
{
  ArtBacktrace * bt;

  bt = g_new (ArtBacktrace, 1);
  bt->id = g_checksum_new (G_CHECKSUM_SHA1);
  bt->frames = (limit != 0)
      ? g_array_sized_new (FALSE, FALSE, sizeof (ArtStackFrame), limit)
      : g_array_new (FALSE, FALSE, sizeof (ArtStackFrame));
  g_array_set_clear_func (bt->frames, (GDestroyNotify) art_stack_frame_destroy);
  bt->frames_json = NULL;

  gum_tls_key_set_value (current_backtrace, bt);

  perform_art_thread_state_transition (env);

  gum_tls_key_set_value (current_backtrace, NULL);

  return bt;
}

void
_on_thread_state_transition_complete (ArtThread * thread)
{
  ArtContext * context;
  ArtStackVisitor visitor = {
    .vtable_storage = {
      .visit = visit_frame,
    },
  };

  context = art_make_context (thread);

  art_stack_visitor_init (&visitor, thread, context, STACK_WALK_SKIP_INLINED_FRAMES, 0, true);
  visitor.vtable = &visitor.vtable_storage;
  visitor.backtrace = gum_tls_key_get_value (current_backtrace);

  art_stack_visitor_walk_stack (&visitor, false);

  cxx_delete (context);
}

static bool
visit_frame (ArtStackVisitor * visitor)
{
  ArtBacktrace * bt = visitor->backtrace;
  ArtStackFrame frame;
  const gchar * description, * dexpc_part;

  frame.method = art_stack_visitor_get_method (visitor);

  art_stack_visitor_describe_location (&frame.description, visitor);

  description = std_string_get_data (&frame.description);
  if (strstr (description, " '<") != NULL)
    goto skip;

  dexpc_part = strstr (description, " at dex PC 0x");
  if (dexpc_part == NULL)
    goto skip;
  frame.dexpc = strtoul (dexpc_part + 13, NULL, 16);

  g_array_append_val (bt->frames, frame);

  g_checksum_update (bt->id, (guchar *) &frame.method, sizeof (frame.method));
  g_checksum_update (bt->id, (guchar *) &frame.dexpc, sizeof (frame.dexpc));

  return true;

skip:
  std_string_destroy (&frame.description);
  return true;
}

static void
art_stack_frame_destroy (ArtStackFrame * frame)
{
  std_string_destroy (&frame->description);
}

void
_destroy (ArtBacktrace * backtrace)
{
  g_free (backtrace->frames_json);
  g_array_free (backtrace->frames, TRUE);
  g_checksum_free (backtrace->id);
  g_free (backtrace);
}

const gchar *
_get_id (ArtBacktrace * backtrace)
{
  return g_checksum_get_string (backtrace->id);
}

const gchar *
_get_frames (ArtBacktrace * backtrace)
{
  GArray * frames = backtrace->frames;
  JsonBuilder * b;
  guint i;
  JsonNode * root;

  if (backtrace->frames_json != NULL)
    return backtrace->frames_json;

  b = json_builder_new_immutable ();

  json_builder_begin_array (b);

  for (i = 0; i != frames->len; i++)
  {
    ArtStackFrame * frame = &g_array_index (frames, ArtStackFrame, i);
    gchar * description, * ret_type, * paren_open, * paren_close, * arg_types, * token, * method_name, * class_name;
    GString * signature;
    gchar * cursor;
    ArtMethod * translated_method;
    StdString location;
    gsize dexpc;
    const gchar * source_file;
    gint32 line_number;

    description = std_string_get_data (&frame->description);

    ret_type = strchr (description, '\\'') + 1;

    paren_open = strchr (ret_type, '(');
    paren_close = strchr (paren_open, ')');
    *paren_open = '\\0';
    *paren_close = '\\0';

    arg_types = paren_open + 1;

    token = strrchr (ret_type, '.');
    *token = '\\0';

    method_name = token + 1;

    token = strrchr (ret_type, ' ');
    *token = '\\0';

    class_name = token + 1;

    signature = g_string_sized_new (128);

    append_jni_type_name (signature, class_name, method_name - class_name - 1);
    g_string_append_c (signature, ',');
    g_string_append (signature, method_name);
    g_string_append (signature, ",(");

    if (arg_types != paren_close)
    {
      for (cursor = arg_types; cursor != NULL;)
      {
        gsize length;
        gchar * next;

        token = strstr (cursor, ", ");
        if (token != NULL)
        {
          length = token - cursor;
          next = token + 2;
        }
        else
        {
          length = paren_close - cursor;
          next = NULL;
        }

        append_jni_type_name (signature, cursor, length);

        cursor = next;
      }
    }

    g_string_append_c (signature, ')');

    append_jni_type_name (signature, ret_type, class_name - ret_type - 1);

    translated_method = translate_method (frame->method);
    dexpc = (translated_method == frame->method) ? frame->dexpc : 0;

    get_class_location (&location, GSIZE_TO_POINTER (translated_method->declaring_class));

    translate_location (translated_method, dexpc, &source_file, &line_number);

    json_builder_begin_object (b);

    json_builder_set_member_name (b, "signature");
    json_builder_add_string_value (b, signature->str);

    json_builder_set_member_name (b, "origin");
    json_builder_add_string_value (b, std_string_get_data (&location));

    json_builder_set_member_name (b, "className");
    json_builder_add_string_value (b, class_name);

    json_builder_set_member_name (b, "methodName");
    json_builder_add_string_value (b, method_name);

    json_builder_set_member_name (b, "methodFlags");
    json_builder_add_int_value (b, translated_method->access_flags);

    json_builder_set_member_name (b, "fileName");
    json_builder_add_string_value (b, source_file);

    json_builder_set_member_name (b, "lineNumber");
    json_builder_add_int_value (b, line_number);

    json_builder_end_object (b);

    std_string_destroy (&location);
    g_string_free (signature, TRUE);
  }

  json_builder_end_array (b);

  root = json_builder_get_root (b);
  backtrace->frames_json = json_to_string (root, FALSE);
  json_node_unref (root);

  return backtrace->frames_json;
}

static void
append_jni_type_name (GString * s,
                      const gchar * name,
                      gsize length)
{
  gchar shorty = '\\0';
  gsize i;

  switch (name[0])
  {
    case 'b':
      if (strncmp (name, "boolean", length) == 0)
        shorty = 'Z';
      else if (strncmp (name, "byte", length) == 0)
        shorty = 'B';
      break;
    case 'c':
      if (strncmp (name, "char", length) == 0)
        shorty = 'C';
      break;
    case 'd':
      if (strncmp (name, "double", length) == 0)
        shorty = 'D';
      break;
    case 'f':
      if (strncmp (name, "float", length) == 0)
        shorty = 'F';
      break;
    case 'i':
      if (strncmp (name, "int", length) == 0)
        shorty = 'I';
      break;
    case 'l':
      if (strncmp (name, "long", length) == 0)
        shorty = 'J';
      break;
    case 's':
      if (strncmp (name, "short", length) == 0)
        shorty = 'S';
      break;
    case 'v':
      if (strncmp (name, "void", length) == 0)
        shorty = 'V';
      break;
  }

  if (shorty != '\\0')
  {
    g_string_append_c (s, shorty);

    return;
  }

  if (length > 2 && name[length - 2] == '[' && name[length - 1] == ']')
  {
    g_string_append_c (s, '[');
    append_jni_type_name (s, name, length - 2);

    return;
  }

  g_string_append_c (s, 'L');

  for (i = 0; i != length; i++)
  {
    gchar ch = name[i];
    if (ch != '.')
      g_string_append_c (s, ch);
    else
      g_string_append_c (s, '/');
  }

  g_string_append_c (s, ';');
}

static void
std_string_destroy (StdString * str)
{
  bool is_large = (str->flags & 1) != 0;
  if (is_large)
    cxx_delete (str->large.data);
}

static gchar *
std_string_get_data (StdString * str)
{
  bool is_large = (str->flags & 1) != 0;
  return is_large ? str->large.data : str->tiny.data;
}
`, { current_backtrace: Memory.alloc(Process.pointerSize), perform_art_thread_state_transition: r, art_make_context: n["art::Thread::GetLongJumpContext"] ?? n["art::Context::Create"], art_stack_visitor_init: n["art::StackVisitor::StackVisitor"], art_stack_visitor_walk_stack: n["art::StackVisitor::WalkStack"], art_stack_visitor_get_method: n["art::StackVisitor::GetMethod"], art_stack_visitor_describe_location: n["art::StackVisitor::DescribeLocation"], translate_method: re.replacedMethods.translate, translate_location: n["art::Monitor::TranslateLocation"], get_class_location: n["art::mirror::Class::GetLocation"], cxx_delete: n.$delete, strtoul: Process.getModuleByName("libc.so").getExportByName("strtoul") }), i = new NativeFunction(o._create, "pointer", ["pointer", "uint"], W), s = new NativeFunction(o._destroy, "void", ["pointer"], W), l = { exceptions: "propagate", scheduling: "exclusive" }, a = new NativeFunction(o._get_id, "pointer", ["pointer"], l), c = new NativeFunction(o._get_frames, "pointer", ["pointer"], l), d = wo(t8, e, o._on_thread_state_transition_complete);
    o._performData = d, r.writePointer(d), o.backtrace = (f, u) => {
      let _ = i(f, u), h = new Un(_);
      return Script.bindWeak(h, p.bind(null, _)), h;
    };
    function p(f) {
      s(f);
    }
    return o.getId = (f) => a(f).readUtf8String(), o.getFrames = (f) => JSON.parse(c(f).readUtf8String()), o;
  }
  var Un = class {
    constructor(e) {
      this.handle = e;
    }
    get id() {
      return ct.getId(this.handle);
    }
    get frames() {
      return ct.getFrames(this.handle);
    }
  };
  function Xn() {
    Mt.forEach((t8) => {
      t8.vtablePtr.writePointer(t8.vtable), t8.vtableCountPtr.writeS32(t8.vtableCount);
    }), Mt.clear();
    for (let t8 of yo.splice(0)) t8.deactivate();
    for (let t8 of Hn.splice(0)) t8.revert();
  }
  function er(t8) {
    return vo(t8, "art::jni::JniIdManager::DecodeMethodId");
  }
  function lo(t8) {
    return vo(t8, "art::jni::JniIdManager::DecodeFieldId");
  }
  function vo(t8, e) {
    let n = V(), r = mo(n).offset, o = r.jniIdManager, i = r.jniIdsIndirection;
    if (o !== null && i !== null) {
      let s = n.artRuntime;
      if (s.add(i).readInt() !== za) {
        let a = s.add(o).readPointer();
        return n[e](a, t8);
      }
    }
    return t8;
  }
  var mc = { ia32: gc, x64: bc, arm: yc, arm64: Ec };
  function gc(t8, e, n, r, o) {
    let i = Qe(o).offset, s = be(o).offset, l;
    return Memory.patchCode(t8, 128, (a) => {
      let c = new X86Writer(a, { pc: t8 }), d = new X86Relocator(e, c), p = [15, 174, 4, 36], f = [15, 174, 12, 36];
      c.putPushax(), c.putMovRegReg("ebp", "esp"), c.putAndRegU32("esp", 4294967280), c.putSubRegImm("esp", 512), c.putBytes(p), c.putMovRegFsU32Ptr("ebx", i.self), c.putCallAddressWithAlignedArguments(re.replacedMethods.findReplacementFromQuickCode, ["eax", "ebx"]), c.putTestRegReg("eax", "eax"), c.putJccShortLabel("je", "restore_registers", "no-hint"), c.putMovRegOffsetPtrReg("ebp", 7 * 4, "eax"), c.putLabel("restore_registers"), c.putBytes(f), c.putMovRegReg("esp", "ebp"), c.putPopax(), c.putJccShortLabel("jne", "invoke_replacement", "no-hint");
      do
        l = d.readOne();
      while (l < n && !d.eoi);
      d.writeAll(), d.eoi || c.putJmpAddress(e.add(l)), c.putLabel("invoke_replacement"), c.putJmpRegOffsetPtr("eax", s.quickCode), c.flush();
    }), l;
  }
  function bc(t8, e, n, r, o) {
    let i = Qe(o).offset, s = be(o).offset, l;
    return Memory.patchCode(t8, 256, (a) => {
      let c = new X86Writer(a, { pc: t8 }), d = new X86Relocator(e, c), p = [15, 174, 4, 36], f = [15, 174, 12, 36];
      c.putPushax(), c.putMovRegReg("rbp", "rsp"), c.putAndRegU32("rsp", 4294967280), c.putSubRegImm("rsp", 512), c.putBytes(p), c.putMovRegGsU32Ptr("rbx", i.self), c.putCallAddressWithAlignedArguments(re.replacedMethods.findReplacementFromQuickCode, ["rdi", "rbx"]), c.putTestRegReg("rax", "rax"), c.putJccShortLabel("je", "restore_registers", "no-hint"), c.putMovRegOffsetPtrReg("rbp", 8 * 8, "rax"), c.putLabel("restore_registers"), c.putBytes(f), c.putMovRegReg("rsp", "rbp"), c.putPopax(), c.putJccShortLabel("jne", "invoke_replacement", "no-hint");
      do
        l = d.readOne();
      while (l < n && !d.eoi);
      d.writeAll(), d.eoi || c.putJmpAddress(e.add(l)), c.putLabel("invoke_replacement"), c.putJmpRegOffsetPtr("rdi", s.quickCode), c.flush();
    }), l;
  }
  function yc(t8, e, n, r, o) {
    let i = be(o).offset, s = e.and(Gn), l;
    return Memory.patchCode(t8, 128, (a) => {
      let c = new ThumbWriter(a, { pc: t8 }), d = new ThumbRelocator(s, c), p = [45, 237, 16, 10], f = [189, 236, 16, 10];
      c.putPushRegs(["r1", "r2", "r3", "r5", "r6", "r7", "r8", "r10", "r11", "lr"]), c.putBytes(p), c.putSubRegRegImm("sp", "sp", 8), c.putStrRegRegOffset("r0", "sp", 0), c.putCallAddressWithArguments(re.replacedMethods.findReplacementFromQuickCode, ["r0", "r9"]), c.putCmpRegImm("r0", 0), c.putBCondLabel("eq", "restore_registers"), c.putStrRegRegOffset("r0", "sp", 0), c.putLabel("restore_registers"), c.putLdrRegRegOffset("r0", "sp", 0), c.putAddRegRegImm("sp", "sp", 8), c.putBytes(f), c.putPopRegs(["lr", "r11", "r10", "r8", "r7", "r6", "r5", "r3", "r2", "r1"]), c.putBCondLabel("ne", "invoke_replacement");
      do
        l = d.readOne();
      while (l < n && !d.eoi);
      d.writeAll(), d.eoi || c.putLdrRegAddress("pc", e.add(l)), c.putLabel("invoke_replacement"), c.putLdrRegRegOffset("pc", "r0", i.quickCode), c.flush();
    }), l;
  }
  function Ec(t8, e, n, { availableScratchRegs: r }, o) {
    let i = be(o).offset, s;
    return Memory.patchCode(t8, 256, (l) => {
      let a = new Arm64Writer(l, { pc: t8 }), c = new Arm64Relocator(e, a);
      a.putPushRegReg("d0", "d1"), a.putPushRegReg("d2", "d3"), a.putPushRegReg("d4", "d5"), a.putPushRegReg("d6", "d7"), a.putPushRegReg("x1", "x2"), a.putPushRegReg("x3", "x4"), a.putPushRegReg("x5", "x6"), a.putPushRegReg("x7", "x20"), a.putPushRegReg("x21", "x22"), a.putPushRegReg("x23", "x24"), a.putPushRegReg("x25", "x26"), a.putPushRegReg("x27", "x28"), a.putPushRegReg("x29", "lr"), a.putSubRegRegImm("sp", "sp", 16), a.putStrRegRegOffset("x0", "sp", 0), a.putCallAddressWithArguments(re.replacedMethods.findReplacementFromQuickCode, ["x0", "x19"]), a.putCmpRegReg("x0", "xzr"), a.putBCondLabel("eq", "restore_registers"), a.putStrRegRegOffset("x0", "sp", 0), a.putLabel("restore_registers"), a.putLdrRegRegOffset("x0", "sp", 0), a.putAddRegRegImm("sp", "sp", 16), a.putPopRegReg("x29", "lr"), a.putPopRegReg("x27", "x28"), a.putPopRegReg("x25", "x26"), a.putPopRegReg("x23", "x24"), a.putPopRegReg("x21", "x22"), a.putPopRegReg("x7", "x20"), a.putPopRegReg("x5", "x6"), a.putPopRegReg("x3", "x4"), a.putPopRegReg("x1", "x2"), a.putPopRegReg("d6", "d7"), a.putPopRegReg("d4", "d5"), a.putPopRegReg("d2", "d3"), a.putPopRegReg("d0", "d1"), a.putBCondLabel("ne", "invoke_replacement");
      do
        s = c.readOne();
      while (s < n && !c.eoi);
      if (c.writeAll(), !c.eoi) {
        let d = Array.from(r)[0];
        a.putLdrRegAddress(d, e.add(s)), a.putBrReg(d);
      }
      a.putLabel("invoke_replacement"), a.putLdrRegRegOffset("x16", "x0", i.quickCode), a.putBrReg("x16"), a.flush();
    }), s;
  }
  var vc = { ia32: co, x64: co, arm: Sc, arm64: wc };
  function co(t8, e, n) {
    Memory.patchCode(t8, 16, (r) => {
      let o = new X86Writer(r, { pc: t8 });
      o.putJmpAddress(e), o.flush();
    });
  }
  function Sc(t8, e, n) {
    let r = t8.and(Gn);
    Memory.patchCode(r, 16, (o) => {
      let i = new ThumbWriter(o, { pc: r });
      i.putLdrRegAddress("pc", e.or(1)), i.flush();
    });
  }
  function wc(t8, e, n) {
    Memory.patchCode(t8, 16, (r) => {
      let o = new Arm64Writer(r, { pc: t8 });
      n === 16 ? o.putLdrRegAddress("x16", e) : o.putAdrpRegAddress("x16", e), o.putBrReg("x16"), o.flush();
    });
  }
  var Ic = { ia32: 5, x64: 16, arm: 8, arm64: 16 };
  var Rt = class {
    constructor(e) {
      this.quickCode = e, this.quickCodeAddress = Process.arch === "arm" ? e.and(Gn) : e, this.redirectSize = 0, this.trampoline = null, this.overwrittenPrologue = null, this.overwrittenPrologueLength = 0;
    }
    _canRelocateCode(e, n) {
      let r = Dn[Process.arch], o = Xl[Process.arch], { quickCodeAddress: i } = this, s = new r(i), l = new o(i, s), a;
      if (Process.arch === "arm64") {
        let c = /* @__PURE__ */ new Set(["x16", "x17"]);
        do {
          let d = l.readOne(), p = new Set(c), { read: f, written: u } = l.input.regsAccessed;
          for (let _ of [f, u]) for (let h of _) {
            let g;
            h.startsWith("w") ? g = "x" + h.substring(1) : g = h, p.delete(g);
          }
          if (p.size === 0) break;
          a = d, c = p;
        } while (a < e && !l.eoi);
        n.availableScratchRegs = c;
      } else do
        a = l.readOne();
      while (a < e && !l.eoi);
      return a >= e;
    }
    _allocateTrampoline() {
      Lt === null && (Lt = sn(S === 4 ? 128 : 256));
      let e = Ic[Process.arch], n, r, o = 1, i = {};
      if (S === 4 || this._canRelocateCode(e, i)) n = e, r = {};
      else {
        let s;
        Process.arch === "x64" ? (n = 5, s = Ba) : Process.arch === "arm64" && (n = 8, s = Va, o = 4096), r = { near: this.quickCodeAddress, maxDistance: s };
      }
      return this.redirectSize = n, this.trampoline = Lt.allocateSlice(r, o), i;
    }
    _destroyTrampoline() {
      Lt.freeSlice(this.trampoline);
    }
    activate(e) {
      let n = this._allocateTrampoline(), { trampoline: r, quickCode: o, redirectSize: i } = this, s = mc[Process.arch], l = s(r, o, i, n, e);
      this.overwrittenPrologueLength = l, this.overwrittenPrologue = Memory.dup(this.quickCodeAddress, l);
      let a = vc[Process.arch];
      a(o, r, i);
    }
    deactivate() {
      let { quickCodeAddress: e, overwrittenPrologueLength: n } = this, r = Dn[Process.arch];
      Memory.patchCode(e, n, (o) => {
        let i = new r(o, { pc: e }), { overwrittenPrologue: s } = this;
        i.putBytes(s.readByteArray(n)), i.flush();
      }), this._destroyTrampoline();
    }
  };
  function Cc(t8) {
    let e = V(), { module: n, artClassLinker: r } = e;
    return t8.equals(r.quickGenericJniTrampoline) || t8.equals(r.quickToInterpreterBridgeTrampoline) || t8.equals(r.quickResolutionTrampoline) || t8.equals(r.quickImtConflictTrampoline) || t8.compare(n.base) >= 0 && t8.compare(n.base.add(n.size)) < 0;
  }
  var zn = class {
    constructor(e) {
      let n = er(e);
      this.methodId = n, this.originalMethod = null, this.hookedMethodId = n, this.replacementMethodId = null, this.interceptor = null;
    }
    replace(e, n, r, o, i) {
      let { kAccCompileDontBother: s, artNterpEntryPoint: l } = i;
      this.originalMethod = uo(this.methodId, o);
      let a = this.originalMethod.accessFlags;
      if ((a & Ua) !== 0 && Ac()) {
        let u = this.originalMethod.jniCode;
        this.hookedMethodId = u.add(2 * S).readPointer(), this.originalMethod = uo(this.hookedMethodId, o);
      }
      let { hookedMethodId: c } = this, d = Lc(c, o);
      this.replacementMethodId = d, xt(d, { jniCode: e, accessFlags: (a & ~(Oa | ja | Mn) | kt | s) >>> 0, quickCode: i.artClassLinker.quickGenericJniTrampoline, interpreterCode: i.artInterpreterToCompiledCodeBridge }, o);
      let p = ho | Pa | Mn;
      (a & kt) === 0 && (p |= Ra), xt(c, { accessFlags: (a & ~p | s) >>> 0 }, o);
      let f = this.originalMethod.quickCode;
      if (l !== null && f.equals(l) && xt(c, { quickCode: i.artQuickToInterpreterBridge }, o), !Cc(f)) {
        let u = new Rt(f);
        u.activate(o), this.interceptor = u;
      }
      re.replacedMethods.set(c, d), ec(c, o);
    }
    revert(e) {
      let { hookedMethodId: n, interceptor: r } = this;
      xt(n, this.originalMethod, e), re.replacedMethods.delete(n), r !== null && (r.deactivate(), this.interceptor = null);
    }
    resolveTarget(e, n, r, o) {
      return this.hookedMethodId;
    }
  };
  function Ac() {
    return X() < 28;
  }
  function uo(t8, e) {
    let r = be(e).offset;
    return ["jniCode", "accessFlags", "quickCode", "interpreterCode"].reduce((o, i) => {
      let s = r[i];
      if (s === void 0) return o;
      let l = t8.add(s), a = i === "accessFlags" ? Aa : Ta;
      return o[i] = a.call(l), o;
    }, {});
  }
  function xt(t8, e, n) {
    let o = be(n).offset;
    Object.keys(e).forEach((i) => {
      let s = o[i];
      if (s === void 0) return;
      let l = t8.add(s);
      (i === "accessFlags" ? La : xa).call(l, e[i]);
    });
  }
  var Bn = class {
    constructor(e) {
      this.methodId = e, this.originalMethod = null;
    }
    replace(e, n, r, o, i) {
      let { methodId: s } = this;
      this.originalMethod = Memory.dup(s, wn);
      let l = r.reduce((f, u) => f + u.size, 0);
      n && l++;
      let a = (s.add(Qr).readU32() | kt) >>> 0, c = l, d = 0, p = l;
      s.add(Qr).writeU32(a), s.add(qa).writeU16(c), s.add(Wa).writeU16(d), s.add(Ka).writeU16(p), s.add(Ya).writeU32(Tc(s)), i.dvmUseJNIBridge(s, e);
    }
    revert(e) {
      Memory.copy(this.methodId, this.originalMethod, wn);
    }
    resolveTarget(e, n, r, o) {
      let i = r.handle.add(_o).readPointer(), s;
      if (n) s = o.dvmDecodeIndirectRef(i, e.$h);
      else {
        let f = e.$borrowClassHandle(r);
        s = o.dvmDecodeIndirectRef(i, f.value), f.unref(r);
      }
      let l;
      n ? l = s.add(Ha).readPointer() : l = s;
      let a = l.toString(16), c = Mt.get(a);
      if (c === void 0) {
        let f = l.add($a), u = l.add(Ga), _ = f.readPointer(), h = u.readS32(), g = h * S, b = Memory.alloc(2 * g);
        Memory.copy(b, _, g), f.writePointer(b), c = { classObject: l, vtablePtr: f, vtableCountPtr: u, vtable: _, vtableCount: h, shadowVtable: b, shadowVtableCount: h, targetMethods: /* @__PURE__ */ new Map() }, Mt.set(a, c);
      }
      let d = this.methodId.toString(16), p = c.targetMethods.get(d);
      if (p === void 0) {
        p = Memory.dup(this.originalMethod, wn);
        let f = c.shadowVtableCount++;
        c.shadowVtable.add(f * S).writePointer(p), p.add(Za).writeU16(f), c.vtableCountPtr.writeS32(c.shadowVtableCount), c.targetMethods.set(d, p);
      }
      return p;
    }
  };
  function Tc(t8) {
    if (Process.arch !== "ia32") return Yr;
    let e = t8.add(Qa).readPointer().readCString();
    if (e === null || e.length === 0 || e.length > 65535) return Yr;
    let n;
    switch (e[0]) {
      case "V":
        n = Xa;
        break;
      case "F":
        n = el;
        break;
      case "D":
        n = tl;
        break;
      case "J":
        n = nl;
        break;
      case "Z":
      case "B":
        n = sl;
        break;
      case "C":
        n = il;
        break;
      case "S":
        n = ol;
        break;
      default:
        n = rl;
        break;
    }
    let r = 0;
    for (let o = e.length - 1; o > 0; o--) {
      let i = e[o];
      r += i === "D" || i === "J" ? 2 : 1;
    }
    return n << al | r;
  }
  function Lc(t8, e) {
    let n = V();
    if (X() < 23) {
      let r = n["art::Thread::CurrentFromGdb"]();
      return n["art::mirror::Object::Clone"](t8, r);
    }
    return n.isUserfaultfdGcActive ? xc(t8, e) : Memory.dup(t8, be(e).size);
  }
  function xc(t8, e) {
    let n = t8.toString(), r = Xr.get(n);
    if (r === void 0) {
      let o = V();
      e.perform((i) => {
        ye(e, i, () => {
          r = o["art::Runtime::CreateCalleeSaveMethod"](o.artRuntime), Memory.copy(r, t8, be(e).size);
        });
      }), Xr.set(n, r);
    }
    return r;
  }
  function tr(t8, e, n) {
    So(t8, e, On, n);
  }
  function nr(t8, e) {
    So(t8, e, jn);
  }
  function rr(t8, e) {
    let n = V();
    if (X() < 26) throw new Error("This API is only available on Android >= 8.0");
    ye(t8, e, (r) => {
      n["art::Runtime::DeoptimizeBootImage"](n.artRuntime);
    });
  }
  function or(t8, e, n) {
    let r = V();
    if (X() < 24) throw new Error("This API is only available on Android >= 7.0");
    let o = r.artInstrumentation;
    if (o === null) throw new Error("Unable to find Instrumentation class in ART; please file a bug");
    let i = false;
    return ye(t8, e, () => {
      i = !!r["art::Instrumentation::IsDeoptimized"](o, n);
    }), i;
  }
  function So(t8, e, n, r) {
    let o = V();
    if (X() < 24) throw new Error("This API is only available on Android >= 7.0");
    ye(t8, e, (i) => {
      if (X() < 30) {
        if (!o.isJdwpStarted()) {
          let l = Nc(o);
          ml.push(l);
        }
        o.isDebuggerActive() || o["art::Dbg::GoActive"]();
        let s = Memory.alloc(8 + S);
        switch (s.writeU32(n), n) {
          case jn:
            break;
          case On:
            s.add(8).writePointer(r);
            break;
          default:
            throw new Error("Unsupported deoptimization kind");
        }
        o["art::Dbg::RequestDeoptimization"](s), o["art::Dbg::ManageDeoptimization"]();
      } else {
        let s = o.artInstrumentation;
        if (s === null) throw new Error("Unable to find Instrumentation class in ART; please file a bug");
        let l = o["art::Instrumentation::EnableDeoptimization"];
        switch (l !== void 0 && (s.add(ul().offset.deoptimizationEnabled).readU8() || l(s)), n) {
          case jn:
            o["art::Instrumentation::DeoptimizeEverything"](s, Memory.allocUtf8String("frida"));
            break;
          case On:
            o["art::Instrumentation::Deoptimize"](s, r);
            break;
          default:
            throw new Error("Unsupported deoptimization kind");
        }
      }
    });
  }
  var Vn = class {
    constructor() {
      let e = Process.getModuleByName("libart.so"), n = e.getExportByName("_ZN3art4JDWP12JdwpAdbState6AcceptEv"), r = e.getExportByName("_ZN3art4JDWP12JdwpAdbState15ReceiveClientFdEv"), o = po(), i = po();
      this._controlFd = o[0], this._clientFd = i[0];
      let s = null;
      s = Interceptor.attach(n, function(l) {
        let a = l[0];
        Memory.scanSync(a.add(8252), 256, "00 ff ff ff ff 00")[0].address.add(1).writeS32(o[1]), s.detach();
      }), Interceptor.replace(r, new NativeCallback(function(l) {
        return Interceptor.revert(r), i[1];
      }, "int", ["pointer"])), Interceptor.flush(), this._handshakeRequest = this._performHandshake();
    }
    async _performHandshake() {
      let e = new UnixInputStream(this._clientFd, { autoClose: false }), n = new UnixOutputStream(this._clientFd, { autoClose: false }), r = [74, 68, 87, 80, 45, 72, 97, 110, 100, 115, 104, 97, 107, 101];
      try {
        await n.writeAll(r), await e.readAll(r.length);
      } catch {
      }
    }
  };
  function Nc(t8) {
    let e = new Vn();
    t8["art::Dbg::SetJdwpAllowed"](1);
    let n = kc();
    t8["art::Dbg::ConfigureJdwp"](n);
    let r = t8["art::InternalDebuggerControlCallback::StartDebugger"];
    return r !== void 0 ? r(NULL) : t8["art::Dbg::StartJdwp"](), e;
  }
  function kc() {
    let t8 = X() < 28 ? 2 : 3, e = 0, n = t8, r = true, o = false, i = e, s = 8 + ut + 2, l = Memory.alloc(s);
    return l.writeU32(n).add(4).writeU8(r ? 1 : 0).add(1).writeU8(o ? 1 : 0).add(1).add(ut).writeU16(i), l;
  }
  function po() {
    Tn === null && (Tn = new NativeFunction(Process.getModuleByName("libc.so").getExportByName("socketpair"), "int", ["int", "int", "int", "pointer"]));
    let t8 = Memory.alloc(8);
    if (Tn(cl, dl, 0, t8) === -1) throw new Error("Unable to create socketpair for JDWP");
    return [t8.readS32(), t8.add(4).readS32()];
  }
  function Mc(t8) {
    let e = vl().offset, n = t8.vm.add(e.globalsLock), r = t8.vm.add(e.globals), o = t8["art::IndirectReferenceTable::Add"], i = t8["art::ReaderWriterMutex::ExclusiveLock"], s = t8["art::ReaderWriterMutex::ExclusiveUnlock"], l = 0;
    return function(a, c, d) {
      i(n, c);
      try {
        return o(r, l, d);
      } finally {
        s(n, c);
      }
    };
  }
  function jc(t8) {
    let e = t8["art::Thread::DecodeJObject"];
    if (e === void 0) throw new Error("art::Thread::DecodeJObject is not available; please file a bug");
    return function(n, r, o) {
      return e(r, o);
    };
  }
  var Oc = { ia32: fo, x64: fo, arm: Rc, arm64: Pc };
  function wo(t8, e, n) {
    let r = V(), o = e.handle.readPointer(), i, s = r.find("_ZN3art3JNIILb1EE14ExceptionClearEP7_JNIEnv");
    s !== null ? i = s : i = o.add(Dt).readPointer();
    let l, a = r.find("_ZN3art3JNIILb1EE10FatalErrorEP7_JNIEnvPKc");
    a !== null ? l = a : l = o.add(Ja).readPointer();
    let c = Oc[Process.arch];
    if (c === void 0) throw new Error("Not yet implemented for " + Process.arch);
    let d = null, p = Qe(t8).offset, f = p.exception, u = /* @__PURE__ */ new Set(), _ = p.isExceptionReportedToInstrumentation;
    _ !== null && u.add(_);
    let h = p.throwLocation;
    h !== null && (u.add(h), u.add(h + S), u.add(h + 2 * S));
    let g = 65536, b = Memory.alloc(g);
    return Memory.patchCode(b, g, (E) => {
      d = c(E, b, i, l, f, u, n);
    }), d._code = b, d._callback = n, d;
  }
  function fo(t8, e, n, r, o, i, s) {
    let l = {}, a = /* @__PURE__ */ new Set(), c = [n];
    for (; c.length > 0; ) {
      let h = c.shift();
      if (Object.values(l).some(({ begin: O, end: M }) => h.compare(O) >= 0 && h.compare(M) < 0)) continue;
      let b = h.toString(), E = { begin: h }, x = null, T = false;
      do {
        if (h.equals(r)) {
          T = true;
          break;
        }
        let O = Instruction.parse(h);
        x = O;
        let M = l[O.address.toString()];
        if (M !== void 0) {
          delete l[M.begin.toString()], l[b] = M, M.begin = E.begin, E = null;
          break;
        }
        let j = null;
        switch (O.mnemonic) {
          case "jmp":
            j = ptr(O.operands[0].value), T = true;
            break;
          case "je":
          case "jg":
          case "jle":
          case "jne":
          case "js":
            j = ptr(O.operands[0].value);
            break;
          case "ret":
            T = true;
            break;
        }
        j !== null && (a.add(j.toString()), c.push(j), c.sort((N, I) => N.compare(I))), h = O.next;
      } while (!T);
      E !== null && (E.end = x.address.add(x.size), l[b] = E);
    }
    let d = Object.keys(l).map((h) => l[h]);
    d.sort((h, g) => h.begin.compare(g.begin));
    let p = l[n.toString()];
    d.splice(d.indexOf(p), 1), d.unshift(p);
    let f = new X86Writer(t8, { pc: e }), u = false, _ = null;
    return d.forEach((h) => {
      let g = h.end.sub(h.begin).toInt32(), b = new X86Relocator(h.begin, f), E;
      for (; (E = b.readOne()) !== 0; ) {
        let x = b.input, { mnemonic: T } = x, O = x.address.toString();
        a.has(O) && f.putLabel(O);
        let M = true;
        switch (T) {
          case "jmp":
            f.putJmpNearLabel(ge(x.operands[0])), M = false;
            break;
          case "je":
          case "jg":
          case "jle":
          case "jne":
          case "js":
            f.putJccNearLabel(T, ge(x.operands[0]), "no-hint"), M = false;
            break;
          case "mov": {
            let [j, N] = x.operands;
            if (j.type === "mem" && N.type === "imm") {
              let I = j.value, v = I.disp;
              if (v === o && N.value.valueOf() === 0) {
                if (_ = I.base, f.putPushfx(), f.putPushax(), f.putMovRegReg("xbp", "xsp"), S === 4) f.putAndRegU32("esp", 4294967280);
                else {
                  let k = _ !== "rdi" ? "rdi" : "rsi";
                  f.putMovRegU64(k, uint64("0xfffffffffffffff0")), f.putAndRegReg("rsp", k);
                }
                f.putCallAddressWithAlignedArguments(s, [_]), f.putMovRegReg("xsp", "xbp"), f.putPopax(), f.putPopfx(), u = true, M = false;
              } else i.has(v) && I.base === _ && (M = false);
            }
            break;
          }
          case "call": {
            let j = x.operands[0];
            j.type === "mem" && j.value.disp === Dt && (S === 4 ? (f.putPopReg("eax"), f.putMovRegRegOffsetPtr("eax", "eax", 4), f.putPushReg("eax")) : f.putMovRegRegOffsetPtr("rdi", "rdi", 8), f.putCallAddressWithArguments(s, []), u = true, M = false);
            break;
          }
        }
        if (M ? b.writeAll() : b.skipOne(), E === g) break;
      }
      b.dispose();
    }), f.dispose(), u || ir(), new NativeFunction(e, "void", ["pointer"], W);
  }
  function Rc(t8, e, n, r, o, i, s) {
    let l = {}, a = /* @__PURE__ */ new Set(), c = ptr(1).not(), d = [n];
    for (; d.length > 0; ) {
      let b = d.shift();
      if (Object.values(l).some(({ begin: v, end: k }) => b.compare(v) >= 0 && b.compare(k) < 0)) continue;
      let x = b.and(c), T = x.toString(), O = b.and(1), M = { begin: x }, j = null, N = false, I = 0;
      do {
        if (b.equals(r)) {
          N = true;
          break;
        }
        let v;
        try {
          v = Instruction.parse(b);
        } catch (z) {
          if (j !== null) {
            N = true;
            break;
          }
          throw z;
        }
        let { mnemonic: k } = v;
        j = v;
        let R = b.and(c).toString(), D = l[R];
        if (D !== void 0) {
          delete l[D.begin.toString()], l[T] = D, D.begin = M.begin, M = null;
          break;
        }
        let U = I === 0, F = null;
        switch (k) {
          case "b":
            F = ptr(v.operands[0].value), N = U;
            break;
          case "beq.w":
          case "beq":
          case "bne":
          case "bne.w":
          case "bgt":
            F = ptr(v.operands[0].value);
            break;
          case "cbz":
          case "cbnz":
            F = ptr(v.operands[1].value);
            break;
          case "pop.w":
            U && (N = v.operands.filter((z) => z.value === "pc").length === 1);
            break;
        }
        switch (k) {
          case "it":
            I = 1;
            break;
          case "itt":
            I = 2;
            break;
          case "ittt":
            I = 3;
            break;
          case "itttt":
            I = 4;
            break;
          default:
            I > 0 && I--;
            break;
        }
        F !== null && (a.add(F.toString()), d.push(F.or(O)), d.sort((z, ee) => z.compare(ee))), b = v.next;
      } while (!N);
      M !== null && (M.end = j.address.add(j.size), l[T] = M);
    }
    let p = Object.keys(l).map((b) => l[b]);
    p.sort((b, E) => b.begin.compare(E.begin));
    let f = l[n.and(c).toString()];
    p.splice(p.indexOf(f), 1), p.unshift(f);
    let u = new ThumbWriter(t8, { pc: e }), _ = false, h = null, g = null;
    return p.forEach((b) => {
      let E = new ThumbRelocator(b.begin, u), x = b.begin, T = b.end, O = 0;
      do {
        if (E.readOne() === 0) throw new Error("Unexpected end of block");
        let j = E.input;
        x = j.address, O = j.size;
        let { mnemonic: N } = j, I = x.toString();
        a.has(I) && u.putLabel(I);
        let v = true;
        switch (N) {
          case "b":
            u.putBLabel(ge(j.operands[0])), v = false;
            break;
          case "beq.w":
            u.putBCondLabelWide("eq", ge(j.operands[0])), v = false;
            break;
          case "bne.w":
            u.putBCondLabelWide("ne", ge(j.operands[0])), v = false;
            break;
          case "beq":
          case "bne":
          case "bgt":
            u.putBCondLabelWide(N.substr(1), ge(j.operands[0])), v = false;
            break;
          case "cbz": {
            let k = j.operands;
            u.putCbzRegLabel(k[0].value, ge(k[1])), v = false;
            break;
          }
          case "cbnz": {
            let k = j.operands;
            u.putCbnzRegLabel(k[0].value, ge(k[1])), v = false;
            break;
          }
          case "str":
          case "str.w": {
            let k = j.operands[1].value, w = k.disp;
            if (w === o) {
              h = k.base;
              let R = h !== "r4" ? "r4" : "r5", D = ["r0", "r1", "r2", "r3", R, "r9", "r12", "lr"];
              u.putPushRegs(D), u.putMrsRegReg(R, "apsr-nzcvq"), u.putCallAddressWithArguments(s, [h]), u.putMsrRegReg("apsr-nzcvq", R), u.putPopRegs(D), _ = true, v = false;
            } else i.has(w) && k.base === h && (v = false);
            break;
          }
          case "ldr": {
            let [k, w] = j.operands;
            if (w.type === "mem") {
              let R = w.value;
              R.base[0] === "r" && R.disp === Dt && (g = k.value);
            }
            break;
          }
          case "blx":
            j.operands[0].value === g && (u.putLdrRegRegOffset("r0", "r0", 4), u.putCallAddressWithArguments(s, ["r0"]), _ = true, g = null, v = false);
            break;
        }
        v ? E.writeAll() : E.skipOne();
      } while (!x.add(O).equals(T));
      E.dispose();
    }), u.dispose(), _ || ir(), new NativeFunction(e.or(1), "void", ["pointer"], W);
  }
  function Pc(t8, e, n, r, o, i, s) {
    let l = {}, a = /* @__PURE__ */ new Set(), c = [n];
    for (; c.length > 0; ) {
      let E = c.shift();
      if (Object.values(l).some(({ begin: N, end: I }) => E.compare(N) >= 0 && E.compare(I) < 0)) continue;
      let T = E.toString(), O = { begin: E }, M = null, j = false;
      do {
        if (E.equals(r)) {
          j = true;
          break;
        }
        let N;
        try {
          N = Instruction.parse(E);
        } catch (k) {
          if (E.readU32() === 0) {
            j = true;
            break;
          } else throw k;
        }
        M = N;
        let I = l[N.address.toString()];
        if (I !== void 0) {
          delete l[I.begin.toString()], l[T] = I, I.begin = O.begin, O = null;
          break;
        }
        let v = null;
        switch (N.mnemonic) {
          case "b":
            v = ptr(N.operands[0].value), j = true;
            break;
          case "b.eq":
          case "b.ne":
          case "b.le":
          case "b.gt":
            v = ptr(N.operands[0].value);
            break;
          case "cbz":
          case "cbnz":
            v = ptr(N.operands[1].value);
            break;
          case "tbz":
          case "tbnz":
            v = ptr(N.operands[2].value);
            break;
          case "ret":
            j = true;
            break;
        }
        v !== null && (a.add(v.toString()), c.push(v), c.sort((k, w) => k.compare(w))), E = N.next;
      } while (!j);
      O !== null && (O.end = M.address.add(M.size), l[T] = O);
    }
    let d = Object.keys(l).map((E) => l[E]);
    d.sort((E, x) => E.begin.compare(x.begin));
    let p = l[n.toString()];
    d.splice(d.indexOf(p), 1), d.unshift(p);
    let f = new Arm64Writer(t8, { pc: e }), u = e.add(f.offset);
    f.putPushAllXRegisters(), f.putCallAddressWithArguments(s, ["x0"]), f.putPopAllXRegisters(), f.putRet(), f.flush();
    let _ = e.add(f.offset), h = false, g = null, b = null;
    return d.forEach((E) => {
      let x = E.end.sub(E.begin).toInt32(), T = new Arm64Relocator(E.begin, f), O;
      for (; (O = T.readOne()) !== 0; ) {
        let M = T.input, { mnemonic: j } = M, N = M.address.toString();
        a.has(N) && f.putLabel(N);
        let I = true;
        switch (j) {
          case "b":
            f.putBLabel(ge(M.operands[0])), I = false;
            break;
          case "b.eq":
          case "b.ne":
          case "b.le":
          case "b.gt":
            f.putBCondLabel(j.substr(2), ge(M.operands[0])), I = false;
            break;
          case "cbz": {
            let v = M.operands;
            f.putCbzRegLabel(v[0].value, ge(v[1])), I = false;
            break;
          }
          case "cbnz": {
            let v = M.operands;
            f.putCbnzRegLabel(v[0].value, ge(v[1])), I = false;
            break;
          }
          case "tbz": {
            let v = M.operands;
            f.putTbzRegImmLabel(v[0].value, v[1].value.valueOf(), ge(v[2])), I = false;
            break;
          }
          case "tbnz": {
            let v = M.operands;
            f.putTbnzRegImmLabel(v[0].value, v[1].value.valueOf(), ge(v[2])), I = false;
            break;
          }
          case "str": {
            let v = M.operands, k = v[0].value, w = v[1].value, R = w.disp;
            k === "xzr" && R === o ? (g = w.base, f.putPushRegReg("x0", "lr"), f.putMovRegReg("x0", g), f.putBlImm(u), f.putPopRegReg("x0", "lr"), h = true, I = false) : i.has(R) && w.base === g && (I = false);
            break;
          }
          case "ldr": {
            let v = M.operands, k = v[1].value;
            k.base[0] === "x" && k.disp === Dt && (b = v[0].value);
            break;
          }
          case "blr":
            M.operands[0].value === b && (f.putLdrRegRegOffset("x0", "x0", 8), f.putCallAddressWithArguments(s, ["x0"]), h = true, b = null, I = false);
            break;
        }
        if (I ? T.writeAll() : T.skipOne(), O === x) break;
      }
      T.dispose();
    }), f.dispose(), h || ir(), new NativeFunction(_, "void", ["pointer"], W);
  }
  function ir() {
    throw new Error("Unable to parse ART internals; please file a bug");
  }
  function Fc(t8) {
    let e = t8["art::ArtMethod::PrettyMethod"];
    e !== void 0 && (Interceptor.attach(e.impl, re.hooks.ArtMethod.prettyMethod), Interceptor.flush());
  }
  function ge(t8) {
    return ptr(t8.value).toString();
  }
  function Dc(t8, e) {
    return new NativeFunction(t8, "pointer", e, W);
  }
  function Uc(t8, e) {
    let n = new NativeFunction(t8, "void", ["pointer"].concat(e), W);
    return function() {
      let r = Memory.alloc(S);
      return n(r, ...arguments), r.readPointer();
    };
  }
  function Nt(t8, e) {
    let { arch: n } = Process;
    switch (n) {
      case "ia32":
      case "arm64": {
        let r;
        n === "ia32" ? r = Ke(64, (s) => {
          let l = 1 + e.length, a = l * 4;
          s.putSubRegImm("esp", a);
          for (let c = 0; c !== l; c++) {
            let d = c * 4;
            s.putMovRegRegOffsetPtr("eax", "esp", a + 4 + d), s.putMovRegOffsetPtrReg("esp", d, "eax");
          }
          s.putCallAddress(t8), s.putAddRegImm("esp", a - 4), s.putRet();
        }) : r = Ke(32, (s) => {
          s.putMovRegReg("x8", "x0"), e.forEach((l, a) => {
            s.putMovRegReg("x" + a, "x" + (a + 1));
          }), s.putLdrRegAddress("x7", t8), s.putBrReg("x7");
        });
        let o = new NativeFunction(r, "void", ["pointer"].concat(e), W), i = function(...s) {
          o(...s);
        };
        return i.handle = r, i.impl = t8, i;
      }
      default: {
        let r = new NativeFunction(t8, "void", ["pointer"].concat(e), W);
        return r.impl = t8, r;
      }
    }
  }
  var Pt = class {
    constructor() {
      this.handle = Memory.alloc(ut);
    }
    dispose() {
      let [e, n] = this._getData();
      n || V().$delete(e);
    }
    disposeToString() {
      let e = this.toString();
      return this.dispose(), e;
    }
    toString() {
      let [e] = this._getData();
      return e.readUtf8String();
    }
    _getData() {
      let e = this.handle, n = (e.readU8() & 1) === 0;
      return [n ? e.add(1) : e.add(2 * S).readPointer(), n];
    }
  };
  var Jn = class {
    $delete() {
      this.dispose(), V().$delete(this);
    }
    constructor(e, n) {
      this.handle = e, this._begin = e, this._end = e.add(S), this._storage = e.add(2 * S), this._elementSize = n;
    }
    init() {
      this.begin = NULL, this.end = NULL, this.storage = NULL;
    }
    dispose() {
      V().$delete(this.begin);
    }
    get begin() {
      return this._begin.readPointer();
    }
    set begin(e) {
      this._begin.writePointer(e);
    }
    get end() {
      return this._end.readPointer();
    }
    set end(e) {
      this._end.writePointer(e);
    }
    get storage() {
      return this._storage.readPointer();
    }
    set storage(e) {
      this._storage.writePointer(e);
    }
    get size() {
      return this.end.sub(this.begin).toInt32() / this._elementSize;
    }
  };
  var pt = class t extends Jn {
    static $new() {
      let e = new t(V().$new(ll));
      return e.init(), e;
    }
    constructor(e) {
      super(e, S);
    }
    get handles() {
      let e = [], n = this.begin, r = this.end;
      for (; !n.equals(r); ) e.push(n.readPointer()), n = n.add(S);
      return e;
    }
  };
  var zc = 0;
  var Io = S;
  var Co = Io + 4;
  var Bc = -1;
  var Ft = class t2 {
    $delete() {
      this.dispose(), V().$delete(this);
    }
    constructor(e) {
      this.handle = e, this._link = e.add(zc), this._numberOfReferences = e.add(Io);
    }
    init(e, n) {
      this.link = e, this.numberOfReferences = n;
    }
    dispose() {
    }
    get link() {
      return new t2(this._link.readPointer());
    }
    set link(e) {
      this._link.writePointer(e);
    }
    get numberOfReferences() {
      return this._numberOfReferences.readS32();
    }
    set numberOfReferences(e) {
      this._numberOfReferences.writeS32(e);
    }
  };
  var Ao = $c(Co);
  var To = Ao + S;
  var Vc = To + S;
  var ft = class t3 extends Ft {
    static $new(e, n) {
      let r = new t3(V().$new(Vc));
      return r.init(e, n), r;
    }
    constructor(e) {
      super(e), this._self = e.add(Ao), this._currentScope = e.add(To);
      let o = (64 - S - 4 - 4) / 4;
      this._scopeLayout = dt.layoutForCapacity(o), this._topHandleScopePtr = null;
    }
    init(e, n) {
      let r = e.add(Qe(n).offset.topHandleScope);
      this._topHandleScopePtr = r, super.init(r.readPointer(), Bc), this.self = e, this.currentScope = dt.$new(this._scopeLayout), r.writePointer(this);
    }
    dispose() {
      this._topHandleScopePtr.writePointer(this.link);
      let e;
      for (; (e = this.currentScope) !== null; ) {
        let n = e.link;
        e.$delete(), this.currentScope = n;
      }
    }
    get self() {
      return this._self.readPointer();
    }
    set self(e) {
      this._self.writePointer(e);
    }
    get currentScope() {
      let e = this._currentScope.readPointer();
      return e.isNull() ? null : new dt(e, this._scopeLayout);
    }
    set currentScope(e) {
      this._currentScope.writePointer(e);
    }
    newHandle(e) {
      return this.currentScope.newHandle(e);
    }
  };
  var dt = class t4 extends Ft {
    static $new(e) {
      let n = new t4(V().$new(e.size), e);
      return n.init(), n;
    }
    constructor(e, n) {
      super(e);
      let { offset: r } = n;
      this._refsStorage = e.add(r.refsStorage), this._pos = e.add(r.pos), this._layout = n;
    }
    init() {
      super.init(NULL, this._layout.numberOfReferences), this.pos = 0;
    }
    get pos() {
      return this._pos.readU32();
    }
    set pos(e) {
      this._pos.writeU32(e);
    }
    newHandle(e) {
      let n = this.pos, r = this._refsStorage.add(n * 4);
      return r.writeS32(e.toInt32()), this.pos = n + 1, r;
    }
    static layoutForCapacity(e) {
      let n = Co, r = n + e * 4;
      return { size: r + 4, numberOfReferences: e, offset: { refsStorage: n, pos: r } };
    }
  };
  var Jc = { arm: function(t8, e) {
    let n = Process.pageSize, r = Memory.alloc(n);
    Memory.protect(r, n, "rwx");
    let o = new NativeCallback(e, "void", ["pointer"]);
    r._onMatchCallback = o;
    let i = [26625, 18947, 17041, 53505, 19202, 18200, 18288, 48896], s = i.length * 2, l = s + 4, a = l + 4;
    return Memory.patchCode(r, a, function(c) {
      i.forEach((d, p) => {
        c.add(p * 2).writeU16(d);
      }), c.add(s).writeS32(t8), c.add(l).writePointer(o);
    }), r.or(1);
  }, arm64: function(t8, e) {
    let n = Process.pageSize, r = Memory.alloc(n);
    Memory.protect(r, n, "rwx");
    let o = new NativeCallback(e, "void", ["pointer"]);
    r._onMatchCallback = o;
    let i = [3107979265, 402653378, 1795293247, 1409286241, 1476395139, 3592355936, 3596551104], s = i.length * 4, l = s + 4, a = l + 8;
    return Memory.patchCode(r, a, function(c) {
      i.forEach((d, p) => {
        c.add(p * 4).writeU32(d);
      }), c.add(s).writeS32(t8), c.add(l).writePointer(o);
    }), r;
  } };
  function sr(t8, e) {
    return (Jc[Process.arch] || Gc)(t8, e);
  }
  function Gc(t8, e) {
    return new NativeCallback((n) => {
      n.readS32() === t8 && e(n);
    }, "void", ["pointer", "pointer"]);
  }
  function $c(t8) {
    let e = t8 % S;
    return e !== 0 ? t8 + S - e : t8;
  }
  var Hc = 4;
  var { pointerSize: J } = Process;
  var Zc = 256;
  var qc = 65536;
  var Wc = 131072;
  var Kc = 33554432;
  var Qc = 67108864;
  var Yc = 134217728;
  var Ve = { exceptions: "propagate" };
  var ko = fe(ud);
  var Xc = fe(fd);
  var ed = fe(ld);
  var ar = null;
  var lr = false;
  var Vt = /* @__PURE__ */ new Map();
  var _t = /* @__PURE__ */ new Map();
  function xe() {
    return ar === null && (ar = td()), ar;
  }
  function td() {
    let t8 = Process.enumerateModules().filter((a) => /jvm.(dll|dylib|so)$/.test(a.name));
    if (t8.length === 0) return null;
    let e = t8[0], n = { flavor: "jvm" }, r = Process.platform === "windows" ? [{ module: e, functions: { JNI_GetCreatedJavaVMs: ["JNI_GetCreatedJavaVMs", "int", ["pointer", "int", "pointer"]], JVM_Sleep: ["JVM_Sleep", "void", ["pointer", "pointer", "long"]], "VMThread::execute": ["VMThread::execute", "void", ["pointer"]], "Method::size": ["Method::size", "int", ["int"]], "Method::set_native_function": ["Method::set_native_function", "void", ["pointer", "pointer", "int"]], "Method::clear_native_function": ["Method::clear_native_function", "void", ["pointer"]], "Method::jmethod_id": ["Method::jmethod_id", "pointer", ["pointer"]], "ClassLoaderDataGraph::classes_do": ["ClassLoaderDataGraph::classes_do", "void", ["pointer"]], "NMethodSweeper::sweep_code_cache": ["NMethodSweeper::sweep_code_cache", "void", []], "OopMapCache::flush_obsolete_entries": ["OopMapCache::flush_obsolete_entries", "void", ["pointer"]] }, variables: { "VM_RedefineClasses::`vftable'": function(a) {
      this.vtableRedefineClasses = a;
    }, "VM_RedefineClasses::doit": function(a) {
      this.redefineClassesDoIt = a;
    }, "VM_RedefineClasses::doit_prologue": function(a) {
      this.redefineClassesDoItPrologue = a;
    }, "VM_RedefineClasses::doit_epilogue": function(a) {
      this.redefineClassesDoItEpilogue = a;
    }, "VM_RedefineClasses::allow_nested_vm_operations": function(a) {
      this.redefineClassesAllow = a;
    }, "NMethodSweeper::_traversals": function(a) {
      this.traversals = a;
    }, "NMethodSweeper::_should_sweep": function(a) {
      this.shouldSweep = a;
    } }, optionals: [] }] : [{ module: e, functions: { JNI_GetCreatedJavaVMs: ["JNI_GetCreatedJavaVMs", "int", ["pointer", "int", "pointer"]], _ZN6Method4sizeEb: ["Method::size", "int", ["int"]], _ZN6Method19set_native_functionEPhb: ["Method::set_native_function", "void", ["pointer", "pointer", "int"]], _ZN6Method21clear_native_functionEv: ["Method::clear_native_function", "void", ["pointer"]], _ZN6Method24restore_unshareable_infoEP10JavaThread: ["Method::restore_unshareable_info", "void", ["pointer", "pointer"]], _ZN6Method24restore_unshareable_infoEP6Thread: ["Method::restore_unshareable_info", "void", ["pointer", "pointer"]], _ZN6Method11link_methodERK12methodHandleP10JavaThread: ["Method::link_method", "void", ["pointer", "pointer", "pointer"]], _ZN6Method10jmethod_idEv: ["Method::jmethod_id", "pointer", ["pointer"]], _ZN6Method10clear_codeEv: function(a) {
      let c = new NativeFunction(a, "void", ["pointer"], Ve);
      this["Method::clear_code"] = function(d) {
        c(d);
      };
    }, _ZN6Method10clear_codeEb: function(a) {
      let c = new NativeFunction(a, "void", ["pointer", "int"], Ve), d = 0;
      this["Method::clear_code"] = function(p) {
        c(p, d);
      };
    }, _ZN18VM_RedefineClasses19mark_dependent_codeEP13InstanceKlass: ["VM_RedefineClasses::mark_dependent_code", "void", ["pointer", "pointer"]], _ZN18VM_RedefineClasses20flush_dependent_codeEv: ["VM_RedefineClasses::flush_dependent_code", "void", []], _ZN18VM_RedefineClasses20flush_dependent_codeEP13InstanceKlassP6Thread: ["VM_RedefineClasses::flush_dependent_code", "void", ["pointer", "pointer", "pointer"]], _ZN18VM_RedefineClasses20flush_dependent_codeE19instanceKlassHandleP6Thread: ["VM_RedefineClasses::flush_dependent_code", "void", ["pointer", "pointer", "pointer"]], _ZN19ResolvedMethodTable21adjust_method_entriesEPb: ["ResolvedMethodTable::adjust_method_entries", "void", ["pointer"]], _ZN15MemberNameTable21adjust_method_entriesEP13InstanceKlassPb: ["MemberNameTable::adjust_method_entries", "void", ["pointer", "pointer", "pointer"]], _ZN17ConstantPoolCache21adjust_method_entriesEPb: function(a) {
      let c = new NativeFunction(a, "void", ["pointer", "pointer"], Ve);
      this["ConstantPoolCache::adjust_method_entries"] = function(d, p, f) {
        c(d, f);
      };
    }, _ZN17ConstantPoolCache21adjust_method_entriesEP13InstanceKlassPb: function(a) {
      let c = new NativeFunction(a, "void", ["pointer", "pointer", "pointer"], Ve);
      this["ConstantPoolCache::adjust_method_entries"] = function(d, p, f) {
        c(d, p, f);
      };
    }, _ZN20ClassLoaderDataGraph10classes_doEP12KlassClosure: ["ClassLoaderDataGraph::classes_do", "void", ["pointer"]], _ZN20ClassLoaderDataGraph22clean_deallocate_listsEb: ["ClassLoaderDataGraph::clean_deallocate_lists", "void", ["int"]], _ZN10JavaThread27thread_from_jni_environmentEP7JNIEnv_: ["JavaThread::thread_from_jni_environment", "pointer", ["pointer"]], _ZN8VMThread7executeEP12VM_Operation: ["VMThread::execute", "void", ["pointer"]], _ZN11OopMapCache22flush_obsolete_entriesEv: ["OopMapCache::flush_obsolete_entries", "void", ["pointer"]], _ZN14NMethodSweeper11force_sweepEv: ["NMethodSweeper::force_sweep", "void", []], _ZN14NMethodSweeper16sweep_code_cacheEv: ["NMethodSweeper::sweep_code_cache", "void", []], _ZN14NMethodSweeper17sweep_in_progressEv: ["NMethodSweeper::sweep_in_progress", "bool", []], JVM_Sleep: ["JVM_Sleep", "void", ["pointer", "pointer", "long"]] }, variables: { _ZN18VM_RedefineClasses14_the_class_oopE: function(a) {
      this.redefineClass = a;
    }, _ZN18VM_RedefineClasses10_the_classE: function(a) {
      this.redefineClass = a;
    }, _ZN18VM_RedefineClasses25AdjustCpoolCacheAndVtable8do_klassEP5Klass: function(a) {
      this.doKlass = a;
    }, _ZN18VM_RedefineClasses22AdjustAndCleanMetadata8do_klassEP5Klass: function(a) {
      this.doKlass = a;
    }, _ZTV18VM_RedefineClasses: function(a) {
      this.vtableRedefineClasses = a;
    }, _ZN18VM_RedefineClasses4doitEv: function(a) {
      this.redefineClassesDoIt = a;
    }, _ZN18VM_RedefineClasses13doit_prologueEv: function(a) {
      this.redefineClassesDoItPrologue = a;
    }, _ZN18VM_RedefineClasses13doit_epilogueEv: function(a) {
      this.redefineClassesDoItEpilogue = a;
    }, _ZN18VM_RedefineClassesD0Ev: function(a) {
      this.redefineClassesDispose0 = a;
    }, _ZN18VM_RedefineClassesD1Ev: function(a) {
      this.redefineClassesDispose1 = a;
    }, _ZNK18VM_RedefineClasses26allow_nested_vm_operationsEv: function(a) {
      this.redefineClassesAllow = a;
    }, _ZNK18VM_RedefineClasses14print_on_errorEP12outputStream: function(a) {
      this.redefineClassesOnError = a;
    }, _ZN13InstanceKlass33create_new_default_vtable_indicesEiP10JavaThread: function(a) {
      this.createNewDefaultVtableIndices = a;
    }, _ZN13InstanceKlass33create_new_default_vtable_indicesEiP6Thread: function(a) {
      this.createNewDefaultVtableIndices = a;
    }, _ZN19Abstract_VM_Version19jre_release_versionEv: function(a) {
      let d = new NativeFunction(a, "pointer", [], Ve)().readCString();
      this.version = d.startsWith("1.8") ? 8 : d.startsWith("9.") ? 9 : parseInt(d.slice(0, 2), 10), this.versionS = d;
    }, _ZN14NMethodSweeper11_traversalsE: function(a) {
      this.traversals = a;
    }, _ZN14NMethodSweeper21_sweep_fractions_leftE: function(a) {
      this.fractions = a;
    }, _ZN14NMethodSweeper13_should_sweepE: function(a) {
      this.shouldSweep = a;
    } }, optionals: ["_ZN6Method24restore_unshareable_infoEP10JavaThread", "_ZN6Method24restore_unshareable_infoEP6Thread", "_ZN6Method11link_methodERK12methodHandleP10JavaThread", "_ZN6Method10clear_codeEv", "_ZN6Method10clear_codeEb", "_ZN18VM_RedefineClasses19mark_dependent_codeEP13InstanceKlass", "_ZN18VM_RedefineClasses20flush_dependent_codeEv", "_ZN18VM_RedefineClasses20flush_dependent_codeEP13InstanceKlassP6Thread", "_ZN18VM_RedefineClasses20flush_dependent_codeE19instanceKlassHandleP6Thread", "_ZN19ResolvedMethodTable21adjust_method_entriesEPb", "_ZN15MemberNameTable21adjust_method_entriesEP13InstanceKlassPb", "_ZN17ConstantPoolCache21adjust_method_entriesEPb", "_ZN17ConstantPoolCache21adjust_method_entriesEP13InstanceKlassPb", "_ZN20ClassLoaderDataGraph22clean_deallocate_listsEb", "_ZN10JavaThread27thread_from_jni_environmentEP7JNIEnv_", "_ZN14NMethodSweeper11force_sweepEv", "_ZN14NMethodSweeper17sweep_in_progressEv", "_ZN18VM_RedefineClasses14_the_class_oopE", "_ZN18VM_RedefineClasses10_the_classE", "_ZN18VM_RedefineClasses25AdjustCpoolCacheAndVtable8do_klassEP5Klass", "_ZN18VM_RedefineClasses22AdjustAndCleanMetadata8do_klassEP5Klass", "_ZN18VM_RedefineClassesD0Ev", "_ZN18VM_RedefineClassesD1Ev", "_ZNK18VM_RedefineClasses14print_on_errorEP12outputStream", "_ZN13InstanceKlass33create_new_default_vtable_indicesEiP10JavaThread", "_ZN13InstanceKlass33create_new_default_vtable_indicesEiP6Thread", "_ZN14NMethodSweeper21_sweep_fractions_leftE"] }], o = [];
    if (r.forEach(function(a) {
      let c = a.module, d = a.functions || {}, p = a.variables || {}, f = new Set(a.optionals || []), u = c.enumerateExports().reduce(function(h, g) {
        return h[g.name] = g, h;
      }, {}), _ = c.enumerateSymbols().reduce(function(h, g) {
        return h[g.name] = g, h;
      }, u);
      Object.keys(d).forEach(function(h) {
        let g = _[h];
        if (g !== void 0) {
          let b = d[h];
          typeof b == "function" ? b.call(n, g.address) : n[b[0]] = new NativeFunction(g.address, b[1], b[2], Ve);
        } else f.has(h) || o.push(h);
      }), Object.keys(p).forEach(function(h) {
        let g = _[h];
        g !== void 0 ? p[h].call(n, g.address) : f.has(h) || o.push(h);
      });
    }), o.length > 0) throw new Error("Java API only partially available; please file a bug. Missing: " + o.join(", "));
    let i = Memory.alloc(J), s = Memory.alloc(Hc);
    if (he("JNI_GetCreatedJavaVMs", n.JNI_GetCreatedJavaVMs(i, 1, s)), s.readInt() === 0) return null;
    n.vm = i.readPointer();
    let l = Process.platform === "windows" ? { $new: ["??2@YAPEAX_K@Z", "pointer", ["ulong"]], $delete: ["??3@YAXPEAX@Z", "void", ["pointer"]] } : { $new: ["_Znwm", "pointer", ["ulong"]], $delete: ["_ZdlPv", "void", ["pointer"]] };
    for (let [a, [c, d, p]] of Object.entries(l)) {
      let f = Module.findGlobalExportByName(c);
      if (f === null && (f = DebugSymbol.fromName(c).address, f.isNull())) throw new Error(`unable to find C++ allocator API, missing: '${c}'`);
      n[a] = new NativeFunction(f, d, p, Ve);
    }
    return n.jvmti = nd(n), n["JavaThread::thread_from_jni_environment"] === void 0 && (n["JavaThread::thread_from_jni_environment"] = od(n)), n;
  }
  function nd(t8) {
    let e = new Le(t8), n;
    return e.perform(() => {
      let r = e.tryGetEnvHandle(wt.v1_0);
      if (r === null) throw new Error("JVMTI not available");
      n = new Me(r, e);
      let o = Memory.alloc(8);
      o.writeU64(It.canTagObjects);
      let i = n.addCapabilities(o);
      he("getEnvJvmti::AddCapabilities", i);
    }), n;
  }
  var rd = { x64: id };
  function od(t8) {
    let e = null, n = rd[Process.arch];
    if (n !== void 0) {
      let o = new Le(t8).perform((i) => i.handle.readPointer().add(6 * J).readPointer());
      e = je(o, n, { limit: 11 });
    }
    return e === null ? () => {
      throw new Error("Unable to make thread_from_jni_environment() helper for the current architecture");
    } : (r) => r.add(e);
  }
  function id(t8) {
    if (t8.mnemonic !== "lea") return null;
    let { base: e, disp: n } = t8.operands[1].value;
    return e === "rdi" && n < 0 ? n : null;
  }
  function Mo(t8, e) {
  }
  var cr = class {
    constructor(e) {
      this.methodId = e, this.method = e.readPointer(), this.originalMethod = null, this.newMethod = null, this.resolved = null, this.impl = null, this.key = e.toString(16);
    }
    replace(e, n, r, o, i) {
      let { key: s } = this, l = _t.get(s);
      l !== void 0 && (_t.delete(s), this.method = l.method, this.originalMethod = l.originalMethod, this.newMethod = l.newMethod, this.resolved = l.resolved), this.impl = e, Vt.set(s, this), Lo(o);
    }
    revert(e) {
      let { key: n } = this;
      Vt.delete(n), _t.set(n, this), Lo(e);
    }
    resolveTarget(e, n, r, o) {
      let { resolved: i, originalMethod: s, methodId: l } = this;
      if (i !== null) return i;
      if (s === null) return l;
      s.oldMethod.vtableIndexPtr.writeS32(-2);
      let c = Memory.alloc(J);
      return c.writePointer(this.method), this.resolved = c, c;
    }
  };
  function Lo(t8) {
    lr || (lr = true, Script.nextTick(sd, t8));
  }
  function sd(t8) {
    let e = new Map(Vt), n = new Map(_t);
    Vt.clear(), _t.clear(), lr = false, t8.perform((r) => {
      let o = xe(), i = o["JavaThread::thread_from_jni_environment"](r.handle), s = false;
      jo(() => {
        e.forEach((l) => {
          let { method: a, originalMethod: c, impl: d, methodId: p, newMethod: f } = l;
          c === null ? (l.originalMethod = Ro(a), l.newMethod = cd(a, d, i), xo(l.newMethod, p, i)) : o["Method::set_native_function"](f.method, d, 0);
        }), n.forEach((l) => {
          let { originalMethod: a, methodId: c, newMethod: d } = l;
          if (a !== null) {
            dd(a);
            let p = a.oldMethod;
            p.oldMethod = d, xo(p, c, i), s = true;
          }
        });
      }), s && ad(r.handle);
    });
  }
  function ad(t8) {
    let { fractions: e, shouldSweep: n, traversals: r, "NMethodSweeper::sweep_code_cache": o, "NMethodSweeper::sweep_in_progress": i, "NMethodSweeper::force_sweep": s, JVM_Sleep: l } = xe();
    if (s !== void 0) Thread.sleep(0.05), s(), Thread.sleep(0.05), s();
    else {
      let a = r.readS64(), c = a + 2;
      for (; c > a; ) e.writeS32(1), l(t8, NULL, 50), i() || jo(() => {
        Thread.sleep(0.05);
      }), n.readU8() === 0 && (e.writeS32(1), o()), a = r.readS64();
    }
  }
  function jo(t8, e, n) {
    let { execute: r, vtable: o, vtableSize: i, doItOffset: s, prologueOffset: l, epilogueOffset: a } = ed(), c = Memory.dup(o, i), d = Memory.alloc(J * 25);
    d.writePointer(c);
    let p = new NativeCallback(t8, "void", ["pointer"]);
    c.add(s).writePointer(p);
    let f = null;
    e !== void 0 && (f = new NativeCallback(e, "int", ["pointer"]), c.add(l).writePointer(f));
    let u = null;
    n !== void 0 && (u = new NativeCallback(n, "void", ["pointer"]), c.add(a).writePointer(u)), r(d);
  }
  function ld() {
    let { vtableRedefineClasses: t8, redefineClassesDoIt: e, redefineClassesDoItPrologue: n, redefineClassesDoItEpilogue: r, redefineClassesOnError: o, redefineClassesAllow: i, redefineClassesDispose0: s, redefineClassesDispose1: l, "VMThread::execute": a } = xe(), c = t8.add(2 * J), d = 15 * J, p = Memory.dup(c, d), f = new NativeCallback(() => {
    }, "void", ["pointer"]), u, _, h;
    for (let g = 0; g !== d; g += J) {
      let b = p.add(g), E = b.readPointer();
      o !== void 0 && E.equals(o) || s !== void 0 && E.equals(s) || l !== void 0 && E.equals(l) ? b.writePointer(f) : E.equals(e) ? u = g : E.equals(n) ? (_ = g, b.writePointer(i)) : E.equals(r) && (h = g, b.writePointer(f));
    }
    return { execute: a, emptyCallback: f, vtable: p, vtableSize: d, doItOffset: u, prologueOffset: _, epilogueOffset: h };
  }
  function Oo(t8) {
    return new cr(t8);
  }
  function xo(t8, e, n) {
    let { method: r, oldMethod: o } = t8, i = xe();
    t8.methodsArray.add(t8.methodIndex * J).writePointer(r), t8.vtableIndex >= 0 && t8.vtable.add(t8.vtableIndex * J).writePointer(r), e.writePointer(r), o.accessFlagsPtr.writeU32((o.accessFlags | qc | Wc) >>> 0);
    let s = i["OopMapCache::flush_obsolete_entries"];
    if (s !== void 0) {
      let { oopMapCache: _ } = t8;
      _.isNull() || s(_);
    }
    let l = i["VM_RedefineClasses::mark_dependent_code"], a = i["VM_RedefineClasses::flush_dependent_code"];
    l !== void 0 ? (l(NULL, t8.instanceKlass), a()) : a(NULL, t8.instanceKlass, n);
    let c = Memory.alloc(1);
    c.writeU8(1), i["ConstantPoolCache::adjust_method_entries"](t8.cache, t8.instanceKlass, c);
    let d = Memory.alloc(3 * J), p = Memory.alloc(J);
    p.writePointer(i.doKlass), d.writePointer(p), d.add(J).writePointer(n), d.add(2 * J).writePointer(n), i.redefineClass !== void 0 && i.redefineClass.writePointer(t8.instanceKlass), i["ClassLoaderDataGraph::classes_do"](d);
    let f = i["ResolvedMethodTable::adjust_method_entries"];
    if (f !== void 0) f(c);
    else {
      let { memberNames: _ } = t8;
      if (!_.isNull()) {
        let h = i["MemberNameTable::adjust_method_entries"];
        h !== void 0 && h(_, t8.instanceKlass, c);
      }
    }
    let u = i["ClassLoaderDataGraph::clean_deallocate_lists"];
    u !== void 0 && u(0);
  }
  function cd(t8, e, n) {
    let r = xe(), o = Ro(t8);
    o.constPtr.writePointer(o.const);
    let i = (o.accessFlags | Zc | Kc | Qc | Yc) >>> 0;
    if (o.accessFlagsPtr.writeU32(i), o.signatureHandler.writePointer(NULL), o.adapter.writePointer(NULL), o.i2iEntry.writePointer(NULL), r["Method::clear_code"](o.method), o.dataPtr.writePointer(NULL), o.countersPtr.writePointer(NULL), o.stackmapPtr.writePointer(NULL), r["Method::clear_native_function"](o.method), r["Method::set_native_function"](o.method, e, 0), r["Method::restore_unshareable_info"](o.method, n), r.version >= 17) {
      let s = Memory.alloc(2 * J);
      s.writePointer(o.method), s.add(J).writePointer(n), r["Method::link_method"](o.method, s, n);
    }
    return o;
  }
  function Ro(t8) {
    let e = ko(), n = t8.add(e.method.constMethodOffset).readPointer(), r = n.add(e.constMethod.sizeOffset).readS32() * J, o = Memory.alloc(r + e.method.size);
    Memory.copy(o, n, r);
    let i = o.add(r);
    Memory.copy(i, t8, e.method.size);
    let s = No(i, o, r), l = No(t8, n, r);
    return s.oldMethod = l, s;
  }
  function No(t8, e, n) {
    let r = xe(), o = ko(), i = t8.add(o.method.constMethodOffset), s = t8.add(o.method.methodDataOffset), l = t8.add(o.method.methodCountersOffset), a = t8.add(o.method.accessFlagsOffset), c = a.readU32(), d = o.getAdapterPointer(t8, e), p = t8.add(o.method.i2iEntryOffset), f = t8.add(o.method.signatureHandlerOffset), u = e.add(o.constMethod.constantPoolOffset).readPointer(), _ = e.add(o.constMethod.stackmapDataOffset), h = u.add(o.constantPool.instanceKlassOffset).readPointer(), g = u.add(o.constantPool.cacheOffset).readPointer(), b = Xc(), E = h.add(b.methodsOffset).readPointer(), x = E.readS32(), T = E.add(J), O = e.add(o.constMethod.methodIdnumOffset).readU16(), M = t8.add(o.method.vtableIndexOffset), j = M.readS32(), N = h.add(b.vtableOffset), I = h.add(b.oopMapCacheOffset).readPointer(), v = r.version >= 10 ? h.add(b.memberNamesOffset).readPointer() : NULL;
    return { method: t8, methodSize: o.method.size, const: e, constSize: n, constPtr: i, dataPtr: s, countersPtr: l, stackmapPtr: _, instanceKlass: h, methodsArray: T, methodsCount: x, methodIndex: O, vtableIndex: j, vtableIndexPtr: M, vtable: N, accessFlags: c, accessFlagsPtr: a, adapter: d, i2iEntry: p, signatureHandler: f, memberNames: v, cache: g, oopMapCache: I };
  }
  function dd(t8) {
    let { oldMethod: e } = t8;
    e.accessFlagsPtr.writeU32(e.accessFlags), e.vtableIndexPtr.writeS32(e.vtableIndex);
  }
  function ud() {
    let t8 = xe(), { version: e } = t8, n;
    e >= 17 ? n = "method:early" : e >= 9 && e <= 16 ? n = "const-method" : n = "method:late";
    let o = t8["Method::size"](1) * J, i = J, s = 2 * J, l = 3 * J, a = 4 * J, c = n === "method:early" ? J : 0, d = a + c, p = d + 4, f = p + 4 + 8, u = f + J, _ = c !== 0 ? a : u, h = o - 2 * J, g = o - J, b = 8, E = b + J, x = E + J, T = n === "const-method" ? J : 0, O = x + T, M = O + 14, j = 2 * J, N = 3 * J;
    return { getAdapterPointer: T !== 0 ? function(v, k) {
      return k.add(x);
    } : function(v, k) {
      return v.add(_);
    }, method: { size: o, constMethodOffset: i, methodDataOffset: s, methodCountersOffset: l, accessFlagsOffset: d, vtableIndexOffset: p, i2iEntryOffset: f, nativeFunctionOffset: h, signatureHandlerOffset: g }, constMethod: { constantPoolOffset: b, stackmapDataOffset: E, sizeOffset: O, methodIdnumOffset: M }, constantPool: { cacheOffset: j, instanceKlassOffset: N } };
  }
  var pd = { x64: hd };
  function fd() {
    let { version: t8, createNewDefaultVtableIndices: e } = xe(), n = pd[Process.arch];
    if (n === void 0) throw new Error(`Missing vtable offset parser for ${Process.arch}`);
    let r = je(e, n, { limit: 32 });
    if (r === null) throw new Error("Unable to deduce vtable offset");
    let o = t8 >= 10 && t8 <= 11 || t8 >= 15 ? 17 : 18, i = r - 7 * J, s = r - 17 * J, l = r - o * J;
    return { vtableOffset: r, methodsOffset: i, memberNamesOffset: s, oopMapCacheOffset: l };
  }
  function hd(t8) {
    if (t8.mnemonic !== "mov") return null;
    let e = t8.operands[0];
    if (e.type !== "mem") return null;
    let { value: n } = e;
    if (n.scale !== 1) return null;
    let { disp: r } = n;
    return r < 256 ? null : r + 16;
  }
  var Po = V;
  try {
    ht();
  } catch {
    Po = xe;
  }
  var mt = Po;
  var _d = `#include <json-glib/json-glib.h>
#include <string.h>

#define kAccStatic 0x0008
#define kAccConstructor 0x00010000

typedef struct _Model Model;
typedef struct _EnumerateMethodsContext EnumerateMethodsContext;

typedef struct _JavaApi JavaApi;
typedef struct _JavaClassApi JavaClassApi;
typedef struct _JavaMethodApi JavaMethodApi;
typedef struct _JavaFieldApi JavaFieldApi;

typedef struct _JNIEnv JNIEnv;
typedef guint8 jboolean;
typedef gint32 jint;
typedef jint jsize;
typedef gpointer jobject;
typedef jobject jclass;
typedef jobject jstring;
typedef jobject jarray;
typedef jarray jobjectArray;
typedef gpointer jfieldID;
typedef gpointer jmethodID;

typedef struct _jvmtiEnv jvmtiEnv;
typedef enum
{
  JVMTI_ERROR_NONE = 0
} jvmtiError;

typedef struct _ArtApi ArtApi;
typedef guint32 ArtHeapReference;
typedef struct _ArtObject ArtObject;
typedef struct _ArtClass ArtClass;
typedef struct _ArtClassLinker ArtClassLinker;
typedef struct _ArtClassVisitor ArtClassVisitor;
typedef struct _ArtClassVisitorVTable ArtClassVisitorVTable;
typedef struct _ArtMethod ArtMethod;
typedef struct _ArtString ArtString;

typedef union _StdString StdString;
typedef struct _StdStringShort StdStringShort;
typedef struct _StdStringLong StdStringLong;

typedef void (* ArtVisitClassesFunc) (ArtClassLinker * linker, ArtClassVisitor * visitor);
typedef const char * (* ArtGetClassDescriptorFunc) (ArtClass * klass, StdString * storage);
typedef void (* ArtPrettyMethodFunc) (StdString * result, ArtMethod * method, jboolean with_signature);

struct _Model
{
  GHashTable * members;
};

struct _EnumerateMethodsContext
{
  GPatternSpec * class_query;
  GPatternSpec * method_query;
  jboolean include_signature;
  jboolean ignore_case;
  jboolean skip_system_classes;
  GHashTable * groups;
};

struct _JavaClassApi
{
  jmethodID get_declared_methods;
  jmethodID get_declared_fields;
};

struct _JavaMethodApi
{
  jmethodID get_name;
  jmethodID get_modifiers;
};

struct _JavaFieldApi
{
  jmethodID get_name;
  jmethodID get_modifiers;
};

struct _JavaApi
{
  jvmtiEnv * jvmti;
  JavaClassApi clazz;
  JavaMethodApi method;
  JavaFieldApi field;
};

struct _JNIEnv
{
  gpointer * functions;
};

struct _jvmtiEnv
{
  gpointer * functions;
};

struct _ArtApi
{
  gboolean available;

  guint class_offset_ifields;
  guint class_offset_methods;
  guint class_offset_sfields;
  guint class_offset_copied_methods_offset;

  guint method_size;
  guint method_offset_access_flags;

  guint field_size;
  guint field_offset_access_flags;

  guint alignment_padding;

  ArtClassLinker * linker;
  ArtVisitClassesFunc visit_classes;
  ArtGetClassDescriptorFunc get_class_descriptor;
  ArtPrettyMethodFunc pretty_method;

  void (* free) (gpointer mem);
};

struct _ArtObject
{
  ArtHeapReference klass;
  ArtHeapReference monitor;
};

struct _ArtClass
{
  ArtObject parent;

  ArtHeapReference class_loader;
};

struct _ArtClassVisitor
{
  ArtClassVisitorVTable * vtable;
  gpointer user_data;
};

struct _ArtClassVisitorVTable
{
  void (* reserved1) (ArtClassVisitor * self);
  void (* reserved2) (ArtClassVisitor * self);
  jboolean (* visit) (ArtClassVisitor * self, ArtClass * klass);
};

struct _ArtString
{
  ArtObject parent;

  gint32 count;
  guint32 hash_code;

  union
  {
    guint16 value[0];
    guint8 value_compressed[0];
  };
};

struct _StdStringShort
{
  guint8 size;
  gchar data[(3 * sizeof (gpointer)) - sizeof (guint8)];
};

struct _StdStringLong
{
  gsize capacity;
  gsize size;
  gchar * data;
};

union _StdString
{
  StdStringShort s;
  StdStringLong l;
};

static void model_add_method (Model * self, const gchar * name, jmethodID id, jint modifiers);
static void model_add_field (Model * self, const gchar * name, jfieldID id, jint modifiers);
static void model_free (Model * model);

static jboolean collect_matching_class_methods (ArtClassVisitor * self, ArtClass * klass);
static gchar * finalize_method_groups_to_json (GHashTable * groups);
static GPatternSpec * make_pattern_spec (const gchar * pattern, jboolean ignore_case);
static gchar * class_name_from_signature (const gchar * signature);
static gchar * format_method_signature (const gchar * name, const gchar * signature);
static void append_type (GString * output, const gchar ** type);

static gpointer read_art_array (gpointer object_base, guint field_offset, guint length_size, guint * length);

static void std_string_destroy (StdString * str);
static gchar * std_string_c_str (StdString * self);

extern GMutex lock;
extern GArray * models;
extern JavaApi java_api;
extern ArtApi art_api;

void
init (void)
{
  g_mutex_init (&lock);
  models = g_array_new (FALSE, FALSE, sizeof (Model *));
}

void
finalize (void)
{
  guint n, i;

  n = models->len;
  for (i = 0; i != n; i++)
  {
    Model * model = g_array_index (models, Model *, i);
    model_free (model);
  }

  g_array_unref (models);
  g_mutex_clear (&lock);
}

Model *
model_new (jclass class_handle,
           gpointer class_object,
           JNIEnv * env)
{
  Model * model;
  GHashTable * members;
  jvmtiEnv * jvmti = java_api.jvmti;
  gpointer * funcs = env->functions;
  jmethodID (* from_reflected_method) (JNIEnv *, jobject) = funcs[7];
  jfieldID (* from_reflected_field) (JNIEnv *, jobject) = funcs[8];
  jobject (* to_reflected_method) (JNIEnv *, jclass, jmethodID, jboolean) = funcs[9];
  jobject (* to_reflected_field) (JNIEnv *, jclass, jfieldID, jboolean) = funcs[12];
  void (* delete_local_ref) (JNIEnv *, jobject) = funcs[23];
  jobject (* call_object_method) (JNIEnv *, jobject, jmethodID, ...) = funcs[34];
  jint (* call_int_method) (JNIEnv *, jobject, jmethodID, ...) = funcs[49];
  const char * (* get_string_utf_chars) (JNIEnv *, jstring, jboolean *) = funcs[169];
  void (* release_string_utf_chars) (JNIEnv *, jstring, const char *) = funcs[170];
  jsize (* get_array_length) (JNIEnv *, jarray) = funcs[171];
  jobject (* get_object_array_element) (JNIEnv *, jobjectArray, jsize) = funcs[173];
  jsize n, i;

  model = g_new (Model, 1);

  members = g_hash_table_new_full (g_str_hash, g_str_equal, g_free, g_free);
  model->members = members;

  if (jvmti != NULL)
  {
    gpointer * jf = jvmti->functions - 1;
    jvmtiError (* deallocate) (jvmtiEnv *, void * mem) = jf[47];
    jvmtiError (* get_class_methods) (jvmtiEnv *, jclass, jint *, jmethodID **) = jf[52];
    jvmtiError (* get_class_fields) (jvmtiEnv *, jclass, jint *, jfieldID **) = jf[53];
    jvmtiError (* get_field_name) (jvmtiEnv *, jclass, jfieldID, char **, char **, char **) = jf[60];
    jvmtiError (* get_field_modifiers) (jvmtiEnv *, jclass, jfieldID, jint *) = jf[62];
    jvmtiError (* get_method_name) (jvmtiEnv *, jmethodID, char **, char **, char **) = jf[64];
    jvmtiError (* get_method_modifiers) (jvmtiEnv *, jmethodID, jint *) = jf[66];
    jint method_count;
    jmethodID * methods;
    jint field_count;
    jfieldID * fields;
    char * name;
    jint modifiers;

    get_class_methods (jvmti, class_handle, &method_count, &methods);
    for (i = 0; i != method_count; i++)
    {
      jmethodID method = methods[i];

      get_method_name (jvmti, method, &name, NULL, NULL);
      get_method_modifiers (jvmti, method, &modifiers);

      model_add_method (model, name, method, modifiers);

      deallocate (jvmti, name);
    }
    deallocate (jvmti, methods);

    get_class_fields (jvmti, class_handle, &field_count, &fields);
    for (i = 0; i != field_count; i++)
    {
      jfieldID field = fields[i];

      get_field_name (jvmti, class_handle, field, &name, NULL, NULL);
      get_field_modifiers (jvmti, class_handle, field, &modifiers);

      model_add_field (model, name, field, modifiers);

      deallocate (jvmti, name);
    }
    deallocate (jvmti, fields);
  }
  else if (art_api.available)
  {
    gpointer elements;
    guint n, i;
    const guint field_arrays[] = {
      art_api.class_offset_ifields,
      art_api.class_offset_sfields
    };
    guint field_array_cursor;
    gboolean merged_fields = art_api.class_offset_sfields == 0;

    elements = read_art_array (class_object, art_api.class_offset_methods, sizeof (gsize), NULL);
    n = *(guint16 *) (class_object + art_api.class_offset_copied_methods_offset);
    for (i = 0; i != n; i++)
    {
      jmethodID id;
      guint32 access_flags;
      jboolean is_static;
      jobject method, name;
      const char * name_str;
      jint modifiers;

      id = elements + (i * art_api.method_size);

      access_flags = *(guint32 *) (id + art_api.method_offset_access_flags);
      if ((access_flags & kAccConstructor) != 0)
        continue;
      is_static = (access_flags & kAccStatic) != 0;
      method = to_reflected_method (env, class_handle, id, is_static);
      name = call_object_method (env, method, java_api.method.get_name);
      name_str = get_string_utf_chars (env, name, NULL);
      modifiers = access_flags & 0xffff;

      model_add_method (model, name_str, id, modifiers);

      release_string_utf_chars (env, name, name_str);
      delete_local_ref (env, name);
      delete_local_ref (env, method);
    }

    for (field_array_cursor = 0; field_array_cursor != G_N_ELEMENTS (field_arrays); field_array_cursor++)
    {
      jboolean is_static;

      if (field_arrays[field_array_cursor] == 0)
        continue;

      if (!merged_fields)
        is_static = field_array_cursor == 1;

      elements = read_art_array (class_object, field_arrays[field_array_cursor], sizeof (guint32), &n);
      for (i = 0; i != n; i++)
      {
        jfieldID id;
        guint32 access_flags;
        jobject field, name;
        const char * name_str;
        jint modifiers;

        id = elements + (i * art_api.field_size);

        access_flags = *(guint32 *) (id + art_api.field_offset_access_flags);
        if (merged_fields)
          is_static = (access_flags & kAccStatic) != 0;
        field = to_reflected_field (env, class_handle, id, is_static);
        name = call_object_method (env, field, java_api.field.get_name);
        name_str = get_string_utf_chars (env, name, NULL);
        modifiers = access_flags & 0xffff;

        model_add_field (model, name_str, id, modifiers);

        release_string_utf_chars (env, name, name_str);
        delete_local_ref (env, name);
        delete_local_ref (env, field);
      }
    }
  }
  else
  {
    jobject elements;

    elements = call_object_method (env, class_handle, java_api.clazz.get_declared_methods);
    n = get_array_length (env, elements);
    for (i = 0; i != n; i++)
    {
      jobject method, name;
      const char * name_str;
      jmethodID id;
      jint modifiers;

      method = get_object_array_element (env, elements, i);
      name = call_object_method (env, method, java_api.method.get_name);
      name_str = get_string_utf_chars (env, name, NULL);
      id = from_reflected_method (env, method);
      modifiers = call_int_method (env, method, java_api.method.get_modifiers);

      model_add_method (model, name_str, id, modifiers);

      release_string_utf_chars (env, name, name_str);
      delete_local_ref (env, name);
      delete_local_ref (env, method);
    }
    delete_local_ref (env, elements);

    elements = call_object_method (env, class_handle, java_api.clazz.get_declared_fields);
    n = get_array_length (env, elements);
    for (i = 0; i != n; i++)
    {
      jobject field, name;
      const char * name_str;
      jfieldID id;
      jint modifiers;

      field = get_object_array_element (env, elements, i);
      name = call_object_method (env, field, java_api.field.get_name);
      name_str = get_string_utf_chars (env, name, NULL);
      id = from_reflected_field (env, field);
      modifiers = call_int_method (env, field, java_api.field.get_modifiers);

      model_add_field (model, name_str, id, modifiers);

      release_string_utf_chars (env, name, name_str);
      delete_local_ref (env, name);
      delete_local_ref (env, field);
    }
    delete_local_ref (env, elements);
  }

  g_mutex_lock (&lock);
  g_array_append_val (models, model);
  g_mutex_unlock (&lock);

  return model;
}

static void
model_add_method (Model * self,
                  const gchar * name,
                  jmethodID id,
                  jint modifiers)
{
  GHashTable * members = self->members;
  gchar * key, type;
  const gchar * value;

  if (name[0] == '$')
    key = g_strdup_printf ("_%s", name);
  else
    key = g_strdup (name);

  type = (modifiers & kAccStatic) != 0 ? 's' : 'i';

  value = g_hash_table_lookup (members, key);
  if (value == NULL)
    g_hash_table_insert (members, key, g_strdup_printf ("m:%c0x%zx", type, id));
  else
    g_hash_table_insert (members, key, g_strdup_printf ("%s:%c0x%zx", value, type, id));
}

static void
model_add_field (Model * self,
                 const gchar * name,
                 jfieldID id,
                 jint modifiers)
{
  GHashTable * members = self->members;
  gchar * key, type;

  if (name[0] == '$')
    key = g_strdup_printf ("_%s", name);
  else
    key = g_strdup (name);
  while (g_hash_table_contains (members, key))
  {
    gchar * new_key = g_strdup_printf ("_%s", key);
    g_free (key);
    key = new_key;
  }

  type = (modifiers & kAccStatic) != 0 ? 's' : 'i';

  g_hash_table_insert (members, key, g_strdup_printf ("f:%c0x%zx", type, id));
}

static void
model_free (Model * model)
{
  g_hash_table_unref (model->members);

  g_free (model);
}

gboolean
model_has (Model * self,
           const gchar * member)
{
  return g_hash_table_contains (self->members, member);
}

const gchar *
model_find (Model * self,
            const gchar * member)
{
  return g_hash_table_lookup (self->members, member);
}

gchar *
model_list (Model * self)
{
  GString * result;
  GHashTableIter iter;
  guint i;
  const gchar * name;

  result = g_string_sized_new (128);

  g_string_append_c (result, '[');

  g_hash_table_iter_init (&iter, self->members);
  for (i = 0; g_hash_table_iter_next (&iter, (gpointer *) &name, NULL); i++)
  {
    if (i > 0)
      g_string_append_c (result, ',');

    g_string_append_c (result, '"');
    g_string_append (result, name);
    g_string_append_c (result, '"');
  }

  g_string_append_c (result, ']');

  return g_string_free (result, FALSE);
}

gchar *
enumerate_methods_art (const gchar * class_query,
                       const gchar * method_query,
                       jboolean include_signature,
                       jboolean ignore_case,
                       jboolean skip_system_classes)
{
  gchar * result;
  EnumerateMethodsContext ctx;
  ArtClassVisitor visitor;
  ArtClassVisitorVTable visitor_vtable = { NULL, };

  ctx.class_query = make_pattern_spec (class_query, ignore_case);
  ctx.method_query = make_pattern_spec (method_query, ignore_case);
  ctx.include_signature = include_signature;
  ctx.ignore_case = ignore_case;
  ctx.skip_system_classes = skip_system_classes;
  ctx.groups = g_hash_table_new_full (NULL, NULL, NULL, NULL);

  visitor.vtable = &visitor_vtable;
  visitor.user_data = &ctx;

  visitor_vtable.visit = collect_matching_class_methods;

  art_api.visit_classes (art_api.linker, &visitor);

  result = finalize_method_groups_to_json (ctx.groups);

  g_hash_table_unref (ctx.groups);
  g_pattern_spec_free (ctx.method_query);
  g_pattern_spec_free (ctx.class_query);

  return result;
}

static jboolean
collect_matching_class_methods (ArtClassVisitor * self,
                                ArtClass * klass)
{
  EnumerateMethodsContext * ctx = self->user_data;
  const char * descriptor;
  StdString descriptor_storage = { 0, };
  gchar * class_name = NULL;
  gchar * class_name_copy = NULL;
  const gchar * normalized_class_name;
  JsonBuilder * group;
  size_t class_name_length;
  GHashTable * seen_method_names;
  gpointer elements;
  guint n, i;

  if (ctx->skip_system_classes && klass->class_loader == 0)
    goto skip_class;

  descriptor = art_api.get_class_descriptor (klass, &descriptor_storage);
  if (descriptor[0] != 'L')
    goto skip_class;

  class_name = class_name_from_signature (descriptor);

  if (ctx->ignore_case)
  {
    class_name_copy = g_utf8_strdown (class_name, -1);
    normalized_class_name = class_name_copy;
  }
  else
  {
    normalized_class_name = class_name;
  }

  if (!g_pattern_match_string (ctx->class_query, normalized_class_name))
    goto skip_class;

  group = NULL;
  class_name_length = strlen (class_name);
  seen_method_names = ctx->include_signature ? NULL : g_hash_table_new_full (g_str_hash, g_str_equal, g_free, NULL);

  elements = read_art_array (klass, art_api.class_offset_methods, sizeof (gsize), NULL);
  n = *(guint16 *) ((gpointer) klass + art_api.class_offset_copied_methods_offset);
  for (i = 0; i != n; i++)
  {
    ArtMethod * method;
    guint32 access_flags;
    jboolean is_constructor;
    StdString method_name = { 0, };
    const gchar * bare_method_name;
    gchar * bare_method_name_copy = NULL;
    const gchar * normalized_method_name;
    gchar * normalized_method_name_copy = NULL;

    method = elements + (i * art_api.method_size);

    access_flags = *(guint32 *) ((gpointer) method + art_api.method_offset_access_flags);
    is_constructor = (access_flags & kAccConstructor) != 0;

    art_api.pretty_method (&method_name, method, ctx->include_signature);
    bare_method_name = std_string_c_str (&method_name);
    if (ctx->include_signature)
    {
      const gchar * return_type_end, * name_begin;
      GString * name;

      return_type_end = strchr (bare_method_name, ' ');
      name_begin = return_type_end + 1 + class_name_length + 1;
      if (is_constructor && g_str_has_prefix (name_begin, "<clinit>"))
        goto skip_method;

      name = g_string_sized_new (64);

      if (is_constructor)
      {
        g_string_append (name, "$init");
        g_string_append (name, strchr (name_begin, '>') + 1);
      }
      else
      {
        g_string_append (name, name_begin);
      }
      g_string_append (name, ": ");
      g_string_append_len (name, bare_method_name, return_type_end - bare_method_name);

      bare_method_name_copy = g_string_free (name, FALSE);
      bare_method_name = bare_method_name_copy;
    }
    else
    {
      const gchar * name_begin;

      name_begin = bare_method_name + class_name_length + 1;
      if (is_constructor && strcmp (name_begin, "<clinit>") == 0)
        goto skip_method;

      if (is_constructor)
        bare_method_name = "$init";
      else
        bare_method_name += class_name_length + 1;
    }

    if (seen_method_names != NULL && g_hash_table_contains (seen_method_names, bare_method_name))
      goto skip_method;

    if (ctx->ignore_case)
    {
      normalized_method_name_copy = g_utf8_strdown (bare_method_name, -1);
      normalized_method_name = normalized_method_name_copy;
    }
    else
    {
      normalized_method_name = bare_method_name;
    }

    if (!g_pattern_match_string (ctx->method_query, normalized_method_name))
      goto skip_method;

    if (group == NULL)
    {
      group = g_hash_table_lookup (ctx->groups, GUINT_TO_POINTER (klass->class_loader));
      if (group == NULL)
      {
        group = json_builder_new_immutable ();
        g_hash_table_insert (ctx->groups, GUINT_TO_POINTER (klass->class_loader), group);

        json_builder_begin_object (group);

        json_builder_set_member_name (group, "loader");
        json_builder_add_int_value (group, klass->class_loader);

        json_builder_set_member_name (group, "classes");
        json_builder_begin_array (group);
      }

      json_builder_begin_object (group);

      json_builder_set_member_name (group, "name");
      json_builder_add_string_value (group, class_name);

      json_builder_set_member_name (group, "methods");
      json_builder_begin_array (group);
    }

    json_builder_add_string_value (group, bare_method_name);

    if (seen_method_names != NULL)
      g_hash_table_add (seen_method_names, g_strdup (bare_method_name));

skip_method:
    g_free (normalized_method_name_copy);
    g_free (bare_method_name_copy);
    std_string_destroy (&method_name);
  }

  if (seen_method_names != NULL)
    g_hash_table_unref (seen_method_names);

  if (group == NULL)
    goto skip_class;

  json_builder_end_array (group);
  json_builder_end_object (group);

skip_class:
  g_free (class_name_copy);
  g_free (class_name);
  std_string_destroy (&descriptor_storage);

  return TRUE;
}

gchar *
enumerate_methods_jvm (const gchar * class_query,
                       const gchar * method_query,
                       jboolean include_signature,
                       jboolean ignore_case,
                       jboolean skip_system_classes,
                       JNIEnv * env)
{
  gchar * result;
  GPatternSpec * class_pattern, * method_pattern;
  GHashTable * groups;
  gpointer * ef = env->functions;
  jobject (* new_global_ref) (JNIEnv *, jobject) = ef[21];
  void (* delete_local_ref) (JNIEnv *, jobject) = ef[23];
  jboolean (* is_same_object) (JNIEnv *, jobject, jobject) = ef[24];
  jvmtiEnv * jvmti = java_api.jvmti;
  gpointer * jf = jvmti->functions - 1;
  jvmtiError (* deallocate) (jvmtiEnv *, void * mem) = jf[47];
  jvmtiError (* get_class_signature) (jvmtiEnv *, jclass, char **, char **) = jf[48];
  jvmtiError (* get_class_methods) (jvmtiEnv *, jclass, jint *, jmethodID **) = jf[52];
  jvmtiError (* get_class_loader) (jvmtiEnv *, jclass, jobject *) = jf[57];
  jvmtiError (* get_method_name) (jvmtiEnv *, jmethodID, char **, char **, char **) = jf[64];
  jvmtiError (* get_loaded_classes) (jvmtiEnv *, jint *, jclass **) = jf[78];
  jint class_count, class_index;
  jclass * classes;

  class_pattern = make_pattern_spec (class_query, ignore_case);
  method_pattern = make_pattern_spec (method_query, ignore_case);
  groups = g_hash_table_new_full (NULL, NULL, NULL, NULL);

  if (get_loaded_classes (jvmti, &class_count, &classes) != JVMTI_ERROR_NONE)
    goto emit_results;

  for (class_index = 0; class_index != class_count; class_index++)
  {
    jclass klass = classes[class_index];
    jobject loader = NULL;
    gboolean have_loader = FALSE;
    char * signature = NULL;
    gchar * class_name = NULL;
    gchar * class_name_copy = NULL;
    const gchar * normalized_class_name;
    jint method_count, method_index;
    jmethodID * methods = NULL;
    JsonBuilder * group = NULL;
    GHashTable * seen_method_names = NULL;

    if (skip_system_classes)
    {
      if (get_class_loader (jvmti, klass, &loader) != JVMTI_ERROR_NONE)
        goto skip_class;
      have_loader = TRUE;

      if (loader == NULL)
        goto skip_class;
    }

    if (get_class_signature (jvmti, klass, &signature, NULL) != JVMTI_ERROR_NONE)
      goto skip_class;

    class_name = class_name_from_signature (signature);

    if (ignore_case)
    {
      class_name_copy = g_utf8_strdown (class_name, -1);
      normalized_class_name = class_name_copy;
    }
    else
    {
      normalized_class_name = class_name;
    }

    if (!g_pattern_match_string (class_pattern, normalized_class_name))
      goto skip_class;

    if (get_class_methods (jvmti, klass, &method_count, &methods) != JVMTI_ERROR_NONE)
      goto skip_class;

    if (!include_signature)
      seen_method_names = g_hash_table_new_full (g_str_hash, g_str_equal, g_free, NULL);

    for (method_index = 0; method_index != method_count; method_index++)
    {
      jmethodID method = methods[method_index];
      const gchar * method_name;
      char * method_name_value = NULL;
      char * method_signature_value = NULL;
      gchar * method_name_copy = NULL;
      const gchar * normalized_method_name;
      gchar * normalized_method_name_copy = NULL;

      if (get_method_name (jvmti, method, &method_name_value, include_signature ? &method_signature_value : NULL, NULL) != JVMTI_ERROR_NONE)
        goto skip_method;
      method_name = method_name_value;

      if (method_name[0] == '<')
      {
        if (strcmp (method_name, "<init>") == 0)
          method_name = "$init";
        else if (strcmp (method_name, "<clinit>") == 0)
          goto skip_method;
      }

      if (include_signature)
      {
        method_name_copy = format_method_signature (method_name, method_signature_value);
        method_name = method_name_copy;
      }

      if (seen_method_names != NULL && g_hash_table_contains (seen_method_names, method_name))
        goto skip_method;

      if (ignore_case)
      {
        normalized_method_name_copy = g_utf8_strdown (method_name, -1);
        normalized_method_name = normalized_method_name_copy;
      }
      else
      {
        normalized_method_name = method_name;
      }

      if (!g_pattern_match_string (method_pattern, normalized_method_name))
        goto skip_method;

      if (group == NULL)
      {
        if (!have_loader && get_class_loader (jvmti, klass, &loader) != JVMTI_ERROR_NONE)
          goto skip_method;

        if (loader == NULL)
        {
          group = g_hash_table_lookup (groups, NULL);
        }
        else
        {
          GHashTableIter iter;
          jobject cur_loader;
          JsonBuilder * cur_group;

          g_hash_table_iter_init (&iter, groups);
          while (g_hash_table_iter_next (&iter, (gpointer *) &cur_loader, (gpointer *) &cur_group))
          {
            if (cur_loader != NULL && is_same_object (env, cur_loader, loader))
            {
              group = cur_group;
              break;
            }
          }
        }

        if (group == NULL)
        {
          jobject l;
          gchar * str;

          l = (loader != NULL) ? new_global_ref (env, loader) : NULL;

          group = json_builder_new_immutable ();
          g_hash_table_insert (groups, l, group);

          json_builder_begin_object (group);

          json_builder_set_member_name (group, "loader");
          str = g_strdup_printf ("0x%" G_GSIZE_MODIFIER "x", GPOINTER_TO_SIZE (l));
          json_builder_add_string_value (group, str);
          g_free (str);

          json_builder_set_member_name (group, "classes");
          json_builder_begin_array (group);
        }

        json_builder_begin_object (group);

        json_builder_set_member_name (group, "name");
        json_builder_add_string_value (group, class_name);

        json_builder_set_member_name (group, "methods");
        json_builder_begin_array (group);
      }

      json_builder_add_string_value (group, method_name);

      if (seen_method_names != NULL)
        g_hash_table_add (seen_method_names, g_strdup (method_name));

skip_method:
      g_free (normalized_method_name_copy);
      g_free (method_name_copy);
      deallocate (jvmti, method_signature_value);
      deallocate (jvmti, method_name_value);
    }

skip_class:
    if (group != NULL)
    {
      json_builder_end_array (group);
      json_builder_end_object (group);
    }

    if (seen_method_names != NULL)
      g_hash_table_unref (seen_method_names);

    deallocate (jvmti, methods);

    g_free (class_name_copy);
    g_free (class_name);
    deallocate (jvmti, signature);

    if (loader != NULL)
      delete_local_ref (env, loader);

    delete_local_ref (env, klass);
  }

  deallocate (jvmti, classes);

emit_results:
  result = finalize_method_groups_to_json (groups);

  g_hash_table_unref (groups);
  g_pattern_spec_free (method_pattern);
  g_pattern_spec_free (class_pattern);

  return result;
}

static gchar *
finalize_method_groups_to_json (GHashTable * groups)
{
  GString * result;
  GHashTableIter iter;
  guint i;
  JsonBuilder * group;

  result = g_string_sized_new (1024);

  g_string_append_c (result, '[');

  g_hash_table_iter_init (&iter, groups);
  for (i = 0; g_hash_table_iter_next (&iter, NULL, (gpointer *) &group); i++)
  {
    JsonNode * root;
    gchar * json;

    if (i > 0)
      g_string_append_c (result, ',');

    json_builder_end_array (group);
    json_builder_end_object (group);

    root = json_builder_get_root (group);
    json = json_to_string (root, FALSE);
    g_string_append (result, json);
    g_free (json);
    json_node_unref (root);

    g_object_unref (group);
  }

  g_string_append_c (result, ']');

  return g_string_free (result, FALSE);
}

static GPatternSpec *
make_pattern_spec (const gchar * pattern,
                   jboolean ignore_case)
{
  GPatternSpec * spec;

  if (ignore_case)
  {
    gchar * str = g_utf8_strdown (pattern, -1);
    spec = g_pattern_spec_new (str);
    g_free (str);
  }
  else
  {
    spec = g_pattern_spec_new (pattern);
  }

  return spec;
}

static gchar *
class_name_from_signature (const gchar * descriptor)
{
  gchar * result, * c;

  result = g_strdup (descriptor + 1);

  for (c = result; *c != '\\0'; c++)
  {
    if (*c == '/')
      *c = '.';
  }

  c[-1] = '\\0';

  return result;
}

static gchar *
format_method_signature (const gchar * name,
                         const gchar * signature)
{
  GString * sig;
  const gchar * cursor;
  gint arg_index;

  sig = g_string_sized_new (128);

  g_string_append (sig, name);

  cursor = signature;
  arg_index = -1;
  while (TRUE)
  {
    const gchar c = *cursor;

    if (c == '(')
    {
      g_string_append_c (sig, c);
      cursor++;
      arg_index = 0;
    }
    else if (c == ')')
    {
      g_string_append_c (sig, c);
      cursor++;
      break;
    }
    else
    {
      if (arg_index >= 1)
        g_string_append (sig, ", ");

      append_type (sig, &cursor);

      if (arg_index != -1)
        arg_index++;
    }
  }

  g_string_append (sig, ": ");
  append_type (sig, &cursor);

  return g_string_free (sig, FALSE);
}

static void
append_type (GString * output,
             const gchar ** type)
{
  const gchar * cursor = *type;

  switch (*cursor)
  {
    case 'Z':
      g_string_append (output, "boolean");
      cursor++;
      break;
    case 'B':
      g_string_append (output, "byte");
      cursor++;
      break;
    case 'C':
      g_string_append (output, "char");
      cursor++;
      break;
    case 'S':
      g_string_append (output, "short");
      cursor++;
      break;
    case 'I':
      g_string_append (output, "int");
      cursor++;
      break;
    case 'J':
      g_string_append (output, "long");
      cursor++;
      break;
    case 'F':
      g_string_append (output, "float");
      cursor++;
      break;
    case 'D':
      g_string_append (output, "double");
      cursor++;
      break;
    case 'V':
      g_string_append (output, "void");
      cursor++;
      break;
    case 'L':
    {
      gchar ch;

      cursor++;
      for (; (ch = *cursor) != ';'; cursor++)
      {
        g_string_append_c (output, (ch != '/') ? ch : '.');
      }
      cursor++;

      break;
    }
    case '[':
      *type = cursor + 1;
      append_type (output, type);
      g_string_append (output, "[]");
      return;
    default:
      g_string_append (output, "BUG");
      cursor++;
  }

  *type = cursor;
}

void
dealloc (gpointer mem)
{
  g_free (mem);
}

static gpointer
read_art_array (gpointer object_base,
                guint field_offset,
                guint length_size,
                guint * length)
{
  gpointer result, header;
  guint n;

  header = GSIZE_TO_POINTER (*(guint64 *) (object_base + field_offset));
  if (header != NULL)
  {
    result = header + length_size;
    if (length_size == sizeof (guint32))
      n = *(guint32 *) header;
    else
      n = *(guint64 *) header;
  }
  else
  {
    result = NULL;
    n = 0;
  }

  if (length != NULL)
    *length = n;

  return result;
}

static void
std_string_destroy (StdString * str)
{
  if ((str->l.capacity & 1) != 0)
    art_api.free (str->l.data);
}

static gchar *
std_string_c_str (StdString * self)
{
  if ((self->l.capacity & 1) != 0)
    return self->l.data;

  return self->s.data;
}
`;
  var md = /(.+)!([^/]+)\/?([isu]+)?/;
  var Ie = null;
  var Do = null;
  var Je = class t5 {
    static build(e, n) {
      return Fo(n), Do(e, n, (r) => new t5(Ie.new(e, r, n)));
    }
    static enumerateMethods(e, n, r) {
      Fo(r);
      let o = e.match(md);
      if (o === null) throw new Error("Invalid query; format is: class!method -- see documentation of Java.enumerateMethods(query) for details");
      let i = Memory.allocUtf8String(o[1]), s = Memory.allocUtf8String(o[2]), l = false, a = false, c = false, d = o[3];
      d !== void 0 && (l = d.indexOf("s") !== -1, a = d.indexOf("i") !== -1, c = d.indexOf("u") !== -1);
      let p;
      if (n.jvmti !== null) {
        let f = Ie.enumerateMethodsJvm(i, s, Ye(l), Ye(a), Ye(c), r);
        try {
          p = JSON.parse(f.readUtf8String()).map((u) => {
            let _ = ptr(u.loader);
            return u.loader = _.isNull() ? null : _, u;
          });
        } finally {
          Ie.dealloc(f);
        }
      } else ye(r.vm, r, (f) => {
        let u = Ie.enumerateMethodsArt(i, s, Ye(l), Ye(a), Ye(c));
        try {
          let _ = n["art::JavaVMExt::AddGlobalRef"], { vm: h } = n;
          p = JSON.parse(u.readUtf8String()).map((g) => {
            let b = g.loader;
            return g.loader = b !== 0 ? _(h, f, ptr(b)) : null, g;
          });
        } finally {
          Ie.dealloc(u);
        }
      });
      return p;
    }
    constructor(e) {
      this.handle = e;
    }
    has(e) {
      return Ie.has(this.handle, Memory.allocUtf8String(e)) !== 0;
    }
    find(e) {
      return Ie.find(this.handle, Memory.allocUtf8String(e)).readUtf8String();
    }
    list() {
      let e = Ie.list(this.handle);
      try {
        return JSON.parse(e.readUtf8String());
      } finally {
        Ie.dealloc(e);
      }
    }
  };
  function Fo(t8) {
    Ie === null && (Ie = gd(t8), Do = bd(Ie, t8.vm));
  }
  function gd(t8) {
    let e = mt(), { jvmti: n = null } = e, { pointerSize: r } = Process, o = 8, i = r, s = 7 * r, l = 10 * 4 + 5 * r, a = o + i + s + l, d = Memory.alloc(a), p = d.add(o), f = p.add(i), { getDeclaredMethods: u, getDeclaredFields: _ } = t8.javaLangClass(), h = t8.javaLangReflectMethod(), g = t8.javaLangReflectField(), b = f;
    [n !== null ? n : NULL, u, _, h.getName, h.getModifiers, g.getName, g.getModifiers].forEach((j) => {
      b = b.writePointer(j).add(r);
    });
    let E = f.add(s), { vm: x } = t8;
    if (e.flavor === "art") {
      let j;
      if (n !== null) j = [0, 0, 0, 0];
      else {
        let k = Zn(x).offset;
        j = [k.ifields, k.methods, k.sfields, k.copiedMethodsOffset];
      }
      let N = be(x), I = Ut(x), v = E;
      [1, ...j, N.size, N.offset.accessFlags, I.size, I.offset.accessFlags, 4294967295].forEach((k) => {
        v = v.writeUInt(k).add(4);
      }), [e.artClassLinker.address, e["art::ClassLinker::VisitClasses"], e["art::mirror::Class::GetDescriptor"], e["art::ArtMethod::PrettyMethod"], Process.getModuleByName("libc.so").getExportByName("free")].forEach((k, w) => {
        k === void 0 && (k = NULL), v = v.writePointer(k).add(r);
      });
    }
    let T = new CModule(_d, { lock: d, models: p, java_api: f, art_api: E }), O = { exceptions: "propagate" }, M = { exceptions: "propagate", scheduling: "exclusive" };
    return { handle: T, new: new NativeFunction(T.model_new, "pointer", ["pointer", "pointer", "pointer"], O), has: new NativeFunction(T.model_has, "bool", ["pointer", "pointer"], M), find: new NativeFunction(T.model_find, "pointer", ["pointer", "pointer"], M), list: new NativeFunction(T.model_list, "pointer", ["pointer"], M), enumerateMethodsArt: new NativeFunction(T.enumerate_methods_art, "pointer", ["pointer", "pointer", "bool", "bool", "bool"], O), enumerateMethodsJvm: new NativeFunction(T.enumerate_methods_jvm, "pointer", ["pointer", "pointer", "bool", "bool", "bool", "pointer"], O), dealloc: new NativeFunction(T.dealloc, "void", ["pointer"], M) };
  }
  function bd(t8, e) {
    let n = mt();
    if (n.flavor !== "art") return yd;
    let r = n["art::JavaVMExt::DecodeGlobal"];
    return function(o, i, s) {
      let l;
      return ye(e, i, (a) => {
        let c = r(e, a, o);
        l = s(c);
      }), l;
    };
  }
  function yd(t8, e, n) {
    return n(NULL);
  }
  function Ye(t8) {
    return t8 ? 1 : 0;
  }
  var gt = class {
    constructor(e, n) {
      this.items = /* @__PURE__ */ new Map(), this.capacity = e, this.destroy = n;
    }
    dispose(e) {
      let { items: n, destroy: r } = this;
      n.forEach((o) => {
        r(o, e);
      }), n.clear();
    }
    get(e) {
      let { items: n } = this, r = n.get(e);
      return r !== void 0 && (n.delete(e), n.set(e, r)), r;
    }
    set(e, n, r) {
      let { items: o } = this, i = o.get(e);
      if (i !== void 0) o.delete(e), this.destroy(i, r);
      else if (o.size === this.capacity) {
        let s = o.keys().next().value, l = o.get(s);
        o.delete(s), this.destroy(l, r);
      }
      o.set(e, n);
    }
  };
  var bt = 1;
  var pr = 256;
  var Uo = 65536;
  var Ed = 305419896;
  var zo = 32;
  var Bo = 12;
  var Vo = 8;
  var Jo = 8;
  var Go = 4;
  var $o = 4;
  var Ho = 12;
  var vd = 0;
  var Sd = 1;
  var wd = 2;
  var Id = 3;
  var Cd = 4;
  var Ad = 5;
  var Td = 6;
  var Ld = 4096;
  var xd = 4097;
  var Nd = 4099;
  var kd = 8192;
  var Md = 8193;
  var jd = 8194;
  var Od = 8195;
  var Rd = 8196;
  var Pd = 8198;
  var Fd = 24;
  var Dd = 28;
  var Ud = 2;
  var zd = 24;
  var Zo = m.from([3, 0, 7, 14, 0]);
  var dr = "Ldalvik/annotation/Throws;";
  var Bd = m.from([0]);
  function Vd(t8) {
    let e = new fr(), n = Object.assign({}, t8);
    return e.addClass(n), e.build();
  }
  var fr = class {
    constructor() {
      this.classes = [];
    }
    addClass(e) {
      this.classes.push(e);
    }
    build() {
      let e = $d(this.classes), { classes: n, interfaces: r, fields: o, methods: i, protos: s, parameters: l, annotationDirectories: a, annotationSets: c, throwsAnnotations: d, types: p, strings: f } = e, u = 0, _ = 0, h = 8, g = 12, b = 20, E = 112;
      u += E;
      let x = u, T = f.length * $o;
      u += T;
      let O = u, M = p.length * Go;
      u += M;
      let j = u, N = s.length * Bo;
      u += N;
      let I = u, v = o.length * Vo;
      u += v;
      let k = u, w = i.length * Jo;
      u += w;
      let R = u, D = n.length * zo;
      u += D;
      let U = u, F = c.map((A) => {
        let P = u;
        return A.offset = P, u += 4 + A.items.length * 4, P;
      }), z = n.reduce((A, P) => (P.classData.constructorMethods.forEach((H) => {
        let [, q, Z] = H;
        (q & pr) === 0 && Z >= 0 && (H.push(u), A.push({ offset: u, superConstructor: Z }), u += zd);
      }), A), []);
      a.forEach((A) => {
        A.offset = u, u += 16 + A.methods.length * 8;
      });
      let ee = r.map((A) => {
        u = ur(u, 4);
        let P = u;
        return A.offset = P, u += 4 + 2 * A.types.length, P;
      }), te = l.map((A) => {
        u = ur(u, 4);
        let P = u;
        return A.offset = P, u += 4 + 2 * A.types.length, P;
      }), ce = [], Q = f.map((A) => {
        let P = u, B = m.from(ve(A.length)), H = m.from(A, "utf8"), q = m.concat([B, H, Bd]);
        return ce.push(q), u += q.length, P;
      }), oe = z.map((A) => {
        let P = u;
        return u += Zo.length, P;
      }), Y = d.map((A) => {
        let P = Gd(A);
        return A.offset = u, u += P.length, P;
      }), ne = n.map((A, P) => {
        A.classData.offset = u;
        let B = Jd(A);
        return u += B.length, B;
      }), Ae = 0, nt = 0;
      u = ur(u, 4);
      let $ = u, Ee = r.length + l.length, Ne = 4 + (o.length > 0 ? 1 : 0) + 2 + c.length + z.length + a.length + (Ee > 0 ? 1 : 0) + 1 + oe.length + d.length + n.length + 1, De = 4 + Ne * Ho;
      u += De;
      let Re = u - U, He = u, C = m.alloc(He);
      C.write(`dex
035`), C.writeUInt32LE(He, 32), C.writeUInt32LE(E, 36), C.writeUInt32LE(Ed, 40), C.writeUInt32LE(Ae, 44), C.writeUInt32LE(nt, 48), C.writeUInt32LE($, 52), C.writeUInt32LE(f.length, 56), C.writeUInt32LE(x, 60), C.writeUInt32LE(p.length, 64), C.writeUInt32LE(O, 68), C.writeUInt32LE(s.length, 72), C.writeUInt32LE(j, 76), C.writeUInt32LE(o.length, 80), C.writeUInt32LE(o.length > 0 ? I : 0, 84), C.writeUInt32LE(i.length, 88), C.writeUInt32LE(k, 92), C.writeUInt32LE(n.length, 96), C.writeUInt32LE(R, 100), C.writeUInt32LE(Re, 104), C.writeUInt32LE(U, 108), Q.forEach((A, P) => {
        C.writeUInt32LE(A, x + P * $o);
      }), p.forEach((A, P) => {
        C.writeUInt32LE(A, O + P * Go);
      }), s.forEach((A, P) => {
        let [B, H, q] = A, Z = j + P * Bo;
        C.writeUInt32LE(B, Z), C.writeUInt32LE(H, Z + 4), C.writeUInt32LE(q !== null ? q.offset : 0, Z + 8);
      }), o.forEach((A, P) => {
        let [B, H, q] = A, Z = I + P * Vo;
        C.writeUInt16LE(B, Z), C.writeUInt16LE(H, Z + 2), C.writeUInt32LE(q, Z + 4);
      }), i.forEach((A, P) => {
        let [B, H, q] = A, Z = k + P * Jo;
        C.writeUInt16LE(B, Z), C.writeUInt16LE(H, Z + 2), C.writeUInt32LE(q, Z + 4);
      }), n.forEach((A, P) => {
        let { interfaces: B, annotationsDirectory: H } = A, q = B !== null ? B.offset : 0, Z = H !== null ? H.offset : 0, rt = 0, Se = R + P * zo;
        C.writeUInt32LE(A.index, Se), C.writeUInt32LE(A.accessFlags, Se + 4), C.writeUInt32LE(A.superClassIndex, Se + 8), C.writeUInt32LE(q, Se + 12), C.writeUInt32LE(A.sourceFileIndex, Se + 16), C.writeUInt32LE(Z, Se + 20), C.writeUInt32LE(A.classData.offset, Se + 24), C.writeUInt32LE(rt, Se + 28);
      }), c.forEach((A, P) => {
        let { items: B } = A, H = F[P];
        C.writeUInt32LE(B.length, H), B.forEach((q, Z) => {
          C.writeUInt32LE(q.offset, H + 4 + Z * 4);
        });
      }), z.forEach((A, P) => {
        let { offset: B, superConstructor: H } = A, q = 1, Z = 1, rt = 1, Se = 0, vt = 4;
        C.writeUInt16LE(q, B), C.writeUInt16LE(Z, B + 2), C.writeUInt16LE(rt, B + 4), C.writeUInt16LE(Se, B + 6), C.writeUInt32LE(oe[P], B + 8), C.writeUInt32LE(vt, B + 12), C.writeUInt16LE(4208, B + 16), C.writeUInt16LE(H, B + 18), C.writeUInt16LE(0, B + 20), C.writeUInt16LE(14, B + 22);
      }), a.forEach((A) => {
        let P = A.offset, B = 0, H = 0, q = A.methods.length, Z = 0;
        C.writeUInt32LE(B, P), C.writeUInt32LE(H, P + 4), C.writeUInt32LE(q, P + 8), C.writeUInt32LE(Z, P + 12), A.methods.forEach((rt, Se) => {
          let vt = P + 16 + Se * 8, [bi, yi] = rt;
          C.writeUInt32LE(bi, vt), C.writeUInt32LE(yi.offset, vt + 4);
        });
      }), r.forEach((A, P) => {
        let B = ee[P];
        C.writeUInt32LE(A.types.length, B), A.types.forEach((H, q) => {
          C.writeUInt16LE(H, B + 4 + q * 2);
        });
      }), l.forEach((A, P) => {
        let B = te[P];
        C.writeUInt32LE(A.types.length, B), A.types.forEach((H, q) => {
          C.writeUInt16LE(H, B + 4 + q * 2);
        });
      }), ce.forEach((A, P) => {
        A.copy(C, Q[P]);
      }), oe.forEach((A) => {
        Zo.copy(C, A);
      }), Y.forEach((A, P) => {
        A.copy(C, d[P].offset);
      }), ne.forEach((A, P) => {
        A.copy(C, n[P].classData.offset);
      }), C.writeUInt32LE(Ne, $);
      let de = [[vd, 1, _], [Sd, f.length, x], [wd, p.length, O], [Id, s.length, j]];
      o.length > 0 && de.push([Cd, o.length, I]), de.push([Ad, i.length, k]), de.push([Td, n.length, R]), c.forEach((A, P) => {
        de.push([Nd, A.items.length, F[P]]);
      }), z.forEach((A) => {
        de.push([Md, 1, A.offset]);
      }), a.forEach((A) => {
        de.push([Pd, 1, A.offset]);
      }), Ee > 0 && de.push([xd, Ee, ee.concat(te)[0]]), de.push([jd, f.length, Q[0]]), oe.forEach((A) => {
        de.push([Od, 1, A]);
      }), d.forEach((A) => {
        de.push([Rd, 1, A.offset]);
      }), n.forEach((A) => {
        de.push([kd, 1, A.classData.offset]);
      }), de.push([Ld, 1, $]), de.forEach((A, P) => {
        let [B, H, q] = A, Z = $ + 4 + P * Ho;
        C.writeUInt16LE(B, Z), C.writeUInt32LE(H, Z + 4), C.writeUInt32LE(q, Z + 8);
      });
      let Nr = new Checksum("sha1");
      return Nr.update(C.slice(g + b)), m.from(Nr.getDigest()).copy(C, g), C.writeUInt32LE(Qd(C, g), h), C;
    }
  };
  function Jd(t8) {
    let { instanceFields: e, constructorMethods: n, virtualMethods: r } = t8.classData;
    return m.from([0].concat(ve(e.length)).concat(ve(n.length)).concat(ve(r.length)).concat(e.reduce((i, [s, l]) => i.concat(ve(s)).concat(ve(l)), [])).concat(n.reduce((i, [s, l, , a]) => i.concat(ve(s)).concat(ve(l)).concat(ve(a || 0)), [])).concat(r.reduce((i, [s, l]) => i.concat(ve(s)).concat(ve(l)).concat([0]), [])));
  }
  function Gd(t8) {
    let { thrownTypes: e } = t8;
    return m.from([Ud].concat(ve(t8.type)).concat([1]).concat(ve(t8.value)).concat([Dd, e.length]).concat(e.reduce((n, r) => (n.push(Fd, r), n), [])));
  }
  function $d(t8) {
    let e = /* @__PURE__ */ new Set(), n = /* @__PURE__ */ new Set(), r = {}, o = [], i = [], s = {}, l = /* @__PURE__ */ new Set(), a = /* @__PURE__ */ new Set();
    t8.forEach((w) => {
      let { name: R, superClass: D, sourceFileName: U } = w;
      e.add("this"), e.add(R), n.add(R), e.add(D), n.add(D), e.add(U), w.interfaces.forEach((F) => {
        e.add(F), n.add(F);
      }), w.fields.forEach((F) => {
        let [z, ee] = F;
        e.add(z), e.add(ee), n.add(ee), o.push([w.name, ee, z]);
      }), w.methods.some(([F]) => F === "<init>") || (w.methods.unshift(["<init>", "V", []]), l.add(R)), w.methods.forEach((F) => {
        let [z, ee, te, ce = [], Q] = F;
        e.add(z);
        let oe = c(ee, te), Y = null;
        if (ce.length > 0) {
          let ne = ce.slice();
          ne.sort(), Y = ne.join("|");
          let Ae = s[Y];
          Ae === void 0 && (Ae = { id: Y, types: ne }, s[Y] = Ae), e.add(dr), n.add(dr), ce.forEach((nt) => {
            e.add(nt), n.add(nt);
          }), e.add("value");
        }
        if (i.push([w.name, oe, z, Y, Q]), z === "<init>") {
          a.add(R + "|" + oe);
          let ne = D + "|" + oe;
          l.has(R) && !a.has(ne) && (i.push([D, oe, z, null, 0]), a.add(ne));
        }
      });
    });
    function c(w, R) {
      let D = [w].concat(R), U = D.join("|");
      if (r[U] !== void 0) return U;
      e.add(w), n.add(w), R.forEach((z) => {
        e.add(z), n.add(z);
      });
      let F = D.map(Kd).join("");
      return e.add(F), r[U] = [U, F, w, R], U;
    }
    let d = Array.from(e);
    d.sort();
    let p = d.reduce((w, R, D) => (w[R] = D, w), {}), f = Array.from(n).map((w) => p[w]);
    f.sort(qo);
    let u = f.reduce((w, R, D) => (w[d[R]] = D, w), {}), _ = Object.keys(r).map((w) => r[w]);
    _.sort(Zd);
    let h = {}, g = _.map((w) => {
      let [, R, D, U] = w, F;
      if (U.length > 0) {
        let z = U.join("|");
        F = h[z], F === void 0 && (F = { types: U.map((ee) => u[ee]), offset: -1 }, h[z] = F);
      } else F = null;
      return [p[R], u[D], F];
    }), b = _.reduce((w, R, D) => {
      let [U] = R;
      return w[U] = D, w;
    }, {}), E = Object.keys(h).map((w) => h[w]), x = o.map((w) => {
      let [R, D, U] = w;
      return [u[R], u[D], p[U]];
    });
    x.sort(qd);
    let T = i.map((w) => {
      let [R, D, U, F, z] = w;
      return [u[R], b[D], p[U], F, z];
    });
    T.sort(Wd);
    let O = Object.keys(s).map((w) => s[w]).map((w) => ({ id: w.id, type: u[dr], value: p.value, thrownTypes: w.types.map((R) => u[R]), offset: -1 })), M = O.map((w) => ({ id: w.id, items: [w], offset: -1 })), j = M.reduce((w, R, D) => (w[R.id] = D, w), {}), N = {}, I = [], v = t8.map((w) => {
      let R = u[w.name], D = bt, U = u[w.superClass], F, z = w.interfaces.map(($) => u[$]);
      if (z.length > 0) {
        z.sort(qo);
        let $ = z.join("|");
        F = N[$], F === void 0 && (F = { types: z, offset: -1 }, N[$] = F);
      } else F = null;
      let ee = p[w.sourceFileName], te = T.reduce(($, Ee, Ne) => {
        let [De, Re, He, C, de] = Ee;
        return De === R && $.push([Ne, He, C, Re, de]), $;
      }, []), ce = null, Q = te.filter(([, , $]) => $ !== null).map(([$, , Ee]) => [$, M[j[Ee]]]);
      Q.length > 0 && (ce = { methods: Q, offset: -1 }, I.push(ce));
      let oe = x.reduce(($, Ee, Ne) => {
        let [De] = Ee;
        return De === R && $.push([Ne > 0 ? 1 : 0, bt]), $;
      }, []), Y = p["<init>"], ne = te.filter(([, $]) => $ === Y).map(([$, , , Ee]) => {
        if (l.has(w.name)) {
          let Ne = -1, De = T.length;
          for (let Re = 0; Re !== De; Re++) {
            let [He, C, de] = T[Re];
            if (He === U && de === Y && C === Ee) {
              Ne = Re;
              break;
            }
          }
          return [$, bt | Uo, Ne];
        } else return [$, bt | Uo | pr, -1];
      }), Ae = Hd(te.filter(([, $]) => $ !== Y).map(([$, , , , Ee]) => [$, Ee | bt | pr]));
      return { index: R, accessFlags: D, superClassIndex: U, interfaces: F, sourceFileIndex: ee, annotationsDirectory: ce, classData: { instanceFields: oe, constructorMethods: ne, virtualMethods: Ae, offset: -1 } };
    }), k = Object.keys(N).map((w) => N[w]);
    return { classes: v, interfaces: k, fields: x, methods: T, protos: g, parameters: E, annotationDirectories: I, annotationSets: M, throwsAnnotations: O, types: f, strings: d };
  }
  function Hd(t8) {
    let e = 0;
    return t8.map(([n, r], o) => {
      let i;
      return o === 0 ? i = [n, r] : i = [n - e, r], e = n, i;
    });
  }
  function qo(t8, e) {
    return t8 - e;
  }
  function Zd(t8, e) {
    let [, , n, r] = t8, [, , o, i] = e;
    if (n < o) return -1;
    if (n > o) return 1;
    let s = r.join("|"), l = i.join("|");
    return s < l ? -1 : s > l ? 1 : 0;
  }
  function qd(t8, e) {
    let [n, r, o] = t8, [i, s, l] = e;
    return n !== i ? n - i : o !== l ? o - l : r - s;
  }
  function Wd(t8, e) {
    let [n, r, o] = t8, [i, s, l] = e;
    return n !== i ? n - i : o !== l ? o - l : r - s;
  }
  function Kd(t8) {
    let e = t8[0];
    return e === "L" || e === "[" ? "L" : t8;
  }
  function ve(t8) {
    if (t8 <= 127) return [t8];
    let e = [], n = false;
    do {
      let r = t8 & 127;
      t8 >>= 7, n = t8 !== 0, n && (r |= 128), e.push(r);
    } while (n);
    return e;
  }
  function ur(t8, e) {
    let n = t8 % e;
    return n === 0 ? t8 : t8 + e - n;
  }
  function Qd(t8, e) {
    let n = 1, r = 0, o = t8.length;
    for (let i = e; i < o; i++) n = (n + t8[i]) % 65521, r = (r + n) % 65521;
    return (r << 16 | n) >>> 0;
  }
  var Wo = Vd;
  var Yd = 1;
  var hr = null;
  var Ko = null;
  function Qo(t8) {
    hr = t8;
  }
  function _r(t8, e, n) {
    let r = Xe(t8);
    return r === null && (t8.indexOf("[") === 0 ? r = mr(t8, e, n) : (t8[0] === "L" && t8[t8.length - 1] === ";" && (t8 = t8.substring(1, t8.length - 1)), r = eu(t8, e, n))), Object.assign({ className: t8 }, r);
  }
  var Yo = { boolean: { name: "Z", type: "uint8", size: 1, byteSize: 1, defaultValue: false, isCompatible(t8) {
    return typeof t8 == "boolean";
  }, fromJni(t8) {
    return !!t8;
  }, toJni(t8) {
    return t8 ? 1 : 0;
  }, read(t8) {
    return t8.readU8();
  }, write(t8, e) {
    t8.writeU8(e);
  }, toString() {
    return this.name;
  } }, byte: { name: "B", type: "int8", size: 1, byteSize: 1, defaultValue: 0, isCompatible(t8) {
    return Number.isInteger(t8) && t8 >= -128 && t8 <= 127;
  }, fromJni: Ce, toJni: Ce, read(t8) {
    return t8.readS8();
  }, write(t8, e) {
    t8.writeS8(e);
  }, toString() {
    return this.name;
  } }, char: { name: "C", type: "uint16", size: 1, byteSize: 2, defaultValue: 0, isCompatible(t8) {
    if (typeof t8 != "string" || t8.length !== 1) return false;
    let e = t8.charCodeAt(0);
    return e >= 0 && e <= 65535;
  }, fromJni(t8) {
    return String.fromCharCode(t8);
  }, toJni(t8) {
    return t8.charCodeAt(0);
  }, read(t8) {
    return t8.readU16();
  }, write(t8, e) {
    t8.writeU16(e);
  }, toString() {
    return this.name;
  } }, short: { name: "S", type: "int16", size: 1, byteSize: 2, defaultValue: 0, isCompatible(t8) {
    return Number.isInteger(t8) && t8 >= -32768 && t8 <= 32767;
  }, fromJni: Ce, toJni: Ce, read(t8) {
    return t8.readS16();
  }, write(t8, e) {
    t8.writeS16(e);
  }, toString() {
    return this.name;
  } }, int: { name: "I", type: "int32", size: 1, byteSize: 4, defaultValue: 0, isCompatible(t8) {
    return Number.isInteger(t8) && t8 >= -2147483648 && t8 <= 2147483647;
  }, fromJni: Ce, toJni: Ce, read(t8) {
    return t8.readS32();
  }, write(t8, e) {
    t8.writeS32(e);
  }, toString() {
    return this.name;
  } }, long: { name: "J", type: "int64", size: 2, byteSize: 8, defaultValue: 0, isCompatible(t8) {
    return typeof t8 == "number" || t8 instanceof Int64;
  }, fromJni: Ce, toJni: Ce, read(t8) {
    return t8.readS64();
  }, write(t8, e) {
    t8.writeS64(e);
  }, toString() {
    return this.name;
  } }, float: { name: "F", type: "float", size: 1, byteSize: 4, defaultValue: 0, isCompatible(t8) {
    return typeof t8 == "number";
  }, fromJni: Ce, toJni: Ce, read(t8) {
    return t8.readFloat();
  }, write(t8, e) {
    t8.writeFloat(e);
  }, toString() {
    return this.name;
  } }, double: { name: "D", type: "double", size: 2, byteSize: 8, defaultValue: 0, isCompatible(t8) {
    return typeof t8 == "number";
  }, fromJni: Ce, toJni: Ce, read(t8) {
    return t8.readDouble();
  }, write(t8, e) {
    t8.writeDouble(e);
  }, toString() {
    return this.name;
  } }, void: { name: "V", type: "void", size: 0, byteSize: 0, defaultValue: void 0, isCompatible(t8) {
    return t8 === void 0;
  }, fromJni() {
  }, toJni() {
    return NULL;
  }, toString() {
    return this.name;
  } } };
  var Xd = new Set(Object.values(Yo).map((t8) => t8.name));
  function Xe(t8) {
    let e = Yo[t8];
    return e !== void 0 ? e : null;
  }
  function eu(t8, e, n) {
    let r = n._types[e ? 1 : 0], o = r[t8];
    return o !== void 0 || (t8 === "java.lang.Object" ? o = tu(n) : o = nu(t8, e, n), r[t8] = o), o;
  }
  function tu(t8) {
    return { name: "Ljava/lang/Object;", type: "pointer", size: 1, defaultValue: NULL, isCompatible(e) {
      return e === null ? true : e === void 0 ? false : e.$h instanceof NativePointer ? true : typeof e == "string";
    }, fromJni(e, n, r) {
      return e.isNull() ? null : t8.cast(e, t8.use("java.lang.Object"), r);
    }, toJni(e, n) {
      return e === null ? NULL : typeof e == "string" ? n.newStringUtf(e) : e.$h;
    } };
  }
  function nu(t8, e, n) {
    let r = null, o = null, i = null;
    function s() {
      return r === null && (r = n.use(t8).class), r;
    }
    function l(c) {
      let d = s();
      return o === null && (o = d.isInstance.overload("java.lang.Object")), o.call(d, c);
    }
    function a() {
      if (i === null) {
        let c = s();
        i = n.use("java.lang.String").class.isAssignableFrom(c);
      }
      return i;
    }
    return { name: Ge(t8), type: "pointer", size: 1, defaultValue: NULL, isCompatible(c) {
      return c === null ? true : c === void 0 ? false : c.$h instanceof NativePointer ? l(c) : typeof c == "string" && a();
    }, fromJni(c, d, p) {
      return c.isNull() ? null : a() && e ? d.stringFromJni(c) : n.cast(c, n.use(t8), p);
    }, toJni(c, d) {
      return c === null ? NULL : typeof c == "string" ? d.newStringUtf(c) : c.$h;
    }, toString() {
      return this.name;
    } };
  }
  var ru = [["Z", "boolean"], ["B", "byte"], ["C", "char"], ["D", "double"], ["F", "float"], ["I", "int"], ["J", "long"], ["S", "short"]].reduce((t8, [e, n]) => (t8["[" + e] = ou("[" + e, n), t8), {});
  function ou(t8, e) {
    let n = y.prototype, r = cu(e), o = { typeName: e, newArray: n["new" + r + "Array"], setRegion: n["set" + r + "ArrayRegion"], getElements: n["get" + r + "ArrayElements"], releaseElements: n["release" + r + "ArrayElements"] };
    return { name: t8, type: "pointer", size: 1, defaultValue: NULL, isCompatible(i) {
      return lu(i, e);
    }, fromJni(i, s, l) {
      return su(i, o, s, l);
    }, toJni(i, s) {
      return au(i, o, s);
    } };
  }
  function mr(t8, e, n) {
    let r = ru[t8];
    if (r !== void 0) return r;
    if (t8.indexOf("[") !== 0) throw new Error("Unsupported type: " + t8);
    let o = t8.substring(1), i = _r(o, e, n), s = 0, l = o.length;
    for (; s !== l && o[s] === "["; ) s++;
    o = o.substring(s), o[0] === "L" && o[o.length - 1] === ";" && (o = o.substring(1, o.length - 1));
    let a = o.replace(/\./g, "/");
    Xd.has(a) ? a = "[".repeat(s) + a : a = "[".repeat(s) + "L" + a + ";";
    let c = "[" + a;
    return o = "[".repeat(s) + o, { name: t8.replace(/\./g, "/"), type: "pointer", size: 1, defaultValue: NULL, isCompatible(d) {
      return d === null ? true : typeof d != "object" || d.length === void 0 ? false : d.every(function(p) {
        return i.isCompatible(p);
      });
    }, fromJni(d, p, f) {
      if (d.isNull()) return null;
      let u = [], _ = p.getArrayLength(d);
      for (let h = 0; h !== _; h++) {
        let g = p.getObjectArrayElement(d, h);
        try {
          u.push(i.fromJni(g, p));
        } finally {
          p.deleteLocalRef(g);
        }
      }
      try {
        u.$w = n.cast(d, n.use(c), f);
      } catch {
        n.use("java.lang.reflect.Array").newInstance(n.use(o).class, 0), u.$w = n.cast(d, n.use(c), f);
      }
      return u.$dispose = iu, u;
    }, toJni(d, p) {
      if (d === null) return NULL;
      if (!(d instanceof Array)) throw new Error("Expected an array");
      let f = d.$w;
      if (f !== void 0) return f.$h;
      let u = d.length, h = n.use(o).$borrowClassHandle(p);
      try {
        let g = p.newObjectArray(u, h.value, NULL);
        p.throwIfExceptionPending();
        for (let b = 0; b !== u; b++) {
          let E = i.toJni(d[b], p);
          try {
            p.setObjectArrayElement(g, b, E);
          } finally {
            i.type === "pointer" && p.getObjectRefType(E) === Yd && p.deleteLocalRef(E);
          }
          p.throwIfExceptionPending();
        }
        return g;
      } finally {
        h.unref(p);
      }
    } };
  }
  function iu() {
    let t8 = this.length;
    for (let e = 0; e !== t8; e++) {
      let n = this[e];
      if (n === null) continue;
      let r = n.$dispose;
      if (r === void 0) break;
      r.call(n);
    }
    this.$w.$dispose();
  }
  function su(t8, e, n, r) {
    if (t8.isNull()) return null;
    let o = Xe(e.typeName), i = n.getArrayLength(t8);
    return new Jt(t8, e, o, i, n, r);
  }
  function au(t8, e, n) {
    if (t8 === null) return NULL;
    let r = t8.$h;
    if (r !== void 0) return r;
    let o = t8.length, i = Xe(e.typeName), s = e.newArray.call(n, o);
    if (s.isNull()) throw new Error("Unable to construct array");
    if (o > 0) {
      let l = i.byteSize, a = i.write, c = i.toJni, d = Memory.alloc(o * i.byteSize);
      for (let p = 0; p !== o; p++) a(d.add(p * l), c(t8[p]));
      e.setRegion.call(n, s, 0, o, d), n.throwIfExceptionPending();
    }
    return s;
  }
  function lu(t8, e) {
    if (t8 === null) return true;
    if (t8 instanceof Jt) return t8.$s.typeName === e;
    if (!(typeof t8 == "object" && t8.length !== void 0)) return false;
    let r = Xe(e);
    return Array.prototype.every.call(t8, (o) => r.isCompatible(o));
  }
  function Jt(t8, e, n, r, o, i = true) {
    if (i) {
      let s = o.newGlobalRef(t8);
      this.$h = s, this.$r = Script.bindWeak(this, o.vm.makeHandleDestructor(s));
    } else this.$h = t8, this.$r = null;
    return this.$s = e, this.$t = n, this.length = r, new Proxy(this, Ko);
  }
  Ko = { has(t8, e) {
    return e in t8 ? true : t8.tryParseIndex(e) !== null;
  }, get(t8, e, n) {
    let r = t8.tryParseIndex(e);
    return r === null ? t8[e] : t8.readElement(r);
  }, set(t8, e, n, r) {
    let o = t8.tryParseIndex(e);
    return o === null ? (t8[e] = n, true) : (t8.writeElement(o, n), true);
  }, ownKeys(t8) {
    let e = [], { length: n } = t8;
    for (let r = 0; r !== n; r++) {
      let o = r.toString();
      e.push(o);
    }
    return e.push("length"), e;
  }, getOwnPropertyDescriptor(t8, e) {
    return t8.tryParseIndex(e) !== null ? { writable: true, configurable: true, enumerable: true } : Object.getOwnPropertyDescriptor(t8, e);
  } };
  Object.defineProperties(Jt.prototype, { $dispose: { enumerable: true, value() {
    let t8 = this.$r;
    t8 !== null && (this.$r = null, Script.unbindWeak(t8));
  } }, $clone: { value(t8) {
    return new Jt(this.$h, this.$s, this.$t, this.length, t8);
  } }, tryParseIndex: { value(t8) {
    if (typeof t8 == "symbol") return null;
    let e = parseInt(t8);
    return isNaN(e) || e < 0 || e >= this.length ? null : e;
  } }, readElement: { value(t8) {
    return this.withElements((e) => {
      let n = this.$t;
      return n.fromJni(n.read(e.add(t8 * n.byteSize)));
    });
  } }, writeElement: { value(t8, e) {
    let { $h: n, $s: r, $t: o } = this, i = hr.getEnv(), s = Memory.alloc(o.byteSize);
    o.write(s, o.toJni(e)), r.setRegion.call(i, n, t8, 1, s);
  } }, withElements: { value(t8) {
    let { $h: e, $s: n } = this, r = hr.getEnv(), o = n.getElements.call(r, e);
    if (o.isNull()) throw new Error("Unable to get array elements");
    try {
      return t8(o);
    } finally {
      n.releaseElements.call(r, e, o);
    }
  } }, toJSON: { value() {
    let { length: t8, $t: e } = this, { byteSize: n, fromJni: r, read: o } = e;
    return this.withElements((i) => {
      let s = [];
      for (let l = 0; l !== t8; l++) {
        let a = r(o(i.add(l * n)));
        s.push(a);
      }
      return s;
    });
  } }, toString: { value() {
    return this.toJSON().toString();
  } } });
  function Ge(t8) {
    return "L" + t8.replace(/\./g, "/") + ";";
  }
  function cu(t8) {
    return t8.charAt(0).toUpperCase() + t8.slice(1);
  }
  function Ce(t8) {
    return t8;
  }
  var du = 4;
  var { ensureClassInitialized: Xo, makeMethodMangler: ii } = Bt;
  var uu = 8;
  var yr = 1;
  var Et = 2;
  var Oe = 3;
  var gr = 1;
  var Er = 2;
  var Gt = 1;
  var si = 2;
  var ei = Symbol("PENDING_USE");
  var ti = "/data/local/tmp";
  var { getCurrentThreadId: Ht, pointerSize: yt } = Process;
  var _e = { state: "empty", factories: [], loaders: null, Integer: null };
  var G = null;
  var K = null;
  var ai = null;
  var li = null;
  var ci = null;
  var di = null;
  var ui = null;
  var ni = null;
  var br = null;
  var tt = /* @__PURE__ */ new Map();
  var Fe = class t6 {
    static _initialize(e, n) {
      G = e, K = n, ai = n.flavor === "art", n.flavor === "jvm" && (Xo = Mo, ii = Oo);
    }
    static _disposeAll(e) {
      _e.factories.forEach((n) => {
        n._dispose(e);
      });
    }
    static get(e) {
      let n = ku(), r = n.factories[0];
      if (e === null) return r;
      let o = n.loaders.get(e);
      if (o !== null) {
        let s = r.cast(o, n.Integer);
        return n.factories[s.intValue()];
      }
      let i = new t6();
      return i.loader = e, i.cacheDir = r.cacheDir, wr(i, e), i;
    }
    constructor() {
      this.cacheDir = ti, this.codeCacheDir = ti + "/dalvik-cache", this.tempFileNaming = { prefix: "frida", suffix: "" }, this._classes = {}, this._classHandles = new gt(10, fu), this._patchedMethods = /* @__PURE__ */ new Set(), this._loader = null, this._types = [{}, {}], _e.factories.push(this);
    }
    _dispose(e) {
      Array.from(this._patchedMethods).forEach((n) => {
        n.implementation = null;
      }), this._patchedMethods.clear(), Xn(), this._classHandles.dispose(e), this._classes = {};
    }
    get loader() {
      return this._loader;
    }
    set loader(e) {
      let n = this._loader === null && e !== null;
      this._loader = e, n && _e.state === "ready" && this === _e.factories[0] && wr(this, e);
    }
    use(e, n = {}) {
      let r = n.cache !== "skip", o = r ? this._getUsedClass(e) : void 0;
      if (o === void 0) try {
        let i = G.getEnv(), { _loader: s } = this, l = s !== null ? _u(e, s, i) : hu(e);
        o = this._make(e, l, i);
      } finally {
        r && this._setUsedClass(e, o);
      }
      return o;
    }
    _getUsedClass(e) {
      let n;
      for (; (n = this._classes[e]) === ei; ) Thread.sleep(0.05);
      return n === void 0 && (this._classes[e] = ei), n;
    }
    _setUsedClass(e, n) {
      n !== void 0 ? this._classes[e] = n : delete this._classes[e];
    }
    _make(e, n, r) {
      let o = pu(), i = Object.create(Cr.prototype, { [Symbol.for("n")]: { value: e }, $n: { get() {
        return this[Symbol.for("n")];
      } }, [Symbol.for("C")]: { value: o }, $C: { get() {
        return this[Symbol.for("C")];
      } }, [Symbol.for("w")]: { value: null, writable: true }, $w: { get() {
        return this[Symbol.for("w")];
      }, set(a) {
        this[Symbol.for("w")] = a;
      } }, [Symbol.for("_s")]: { writable: true }, $_s: { get() {
        return this[Symbol.for("_s")];
      }, set(a) {
        this[Symbol.for("_s")] = a;
      } }, [Symbol.for("c")]: { value: [null] }, $c: { get() {
        return this[Symbol.for("c")];
      } }, [Symbol.for("m")]: { value: /* @__PURE__ */ new Map() }, $m: { get() {
        return this[Symbol.for("m")];
      } }, [Symbol.for("l")]: { value: null, writable: true }, $l: { get() {
        return this[Symbol.for("l")];
      }, set(a) {
        this[Symbol.for("l")] = a;
      } }, [Symbol.for("gch")]: { value: n }, $gch: { get() {
        return this[Symbol.for("gch")];
      } }, [Symbol.for("f")]: { value: this }, $f: { get() {
        return this[Symbol.for("f")];
      } } });
      o.prototype = i;
      let s = new o(null);
      i[Symbol.for("w")] = s, i.$w = s;
      let l = s.$borrowClassHandle(r);
      try {
        let a = l.value;
        Xo(r, a), i.$l = Je.build(a, r);
      } finally {
        l.unref(r);
      }
      return s;
    }
    retain(e) {
      let n = G.getEnv();
      return e.$clone(n);
    }
    cast(e, n, r) {
      let o = G.getEnv(), i = e.$h;
      i === void 0 && (i = e);
      let s = n.$borrowClassHandle(o);
      try {
        if (!o.isInstanceOf(i, s.value)) throw new Error(`Cast from '${o.getObjectClassName(i)}' to '${n.$n}' isn't possible`);
      } finally {
        s.unref(o);
      }
      let l = n.$C;
      return new l(i, Gt, o, r);
    }
    wrap(e, n, r) {
      let o = n.$C, i = new o(e, Gt, r, false);
      return i.$r = Script.bindWeak(i, G.makeHandleDestructor(e)), i;
    }
    array(e, n) {
      let r = G.getEnv(), o = Xe(e);
      o !== null && (e = o.name);
      let i = mr("[" + e, false, this), s = i.toJni(n, r);
      return i.fromJni(s, r, true);
    }
    registerClass(e) {
      let n = G.getEnv(), r = [];
      try {
        let o = this.use("java.lang.Class"), i = n.javaLangReflectMethod(), s = n.vaMethod("pointer", []), l = e.name, a = e.implements || [], c = e.superClass || this.use("java.lang.Object"), d = [], p = [], f = { name: Ge(l), sourceFileName: ju(l), superClass: Ge(c.$n), interfaces: a.map((I) => Ge(I.$n)), fields: d, methods: p }, u = a.slice();
        a.forEach((I) => {
          Array.prototype.slice.call(I.class.getInterfaces()).forEach((v) => {
            let k = this.cast(v, o).getCanonicalName();
            u.push(this.use(k));
          });
        });
        let _ = e.fields || {};
        Object.getOwnPropertyNames(_).forEach((I) => {
          let v = this._getType(_[I]);
          d.push([I, v.name]);
        });
        let h = {}, g = {};
        u.forEach((I) => {
          let v = I.$borrowClassHandle(n);
          r.push(v);
          let k = v.value;
          I.$ownMembers.filter((w) => I[w].overloads !== void 0).forEach((w) => {
            let R = I[w], D = R.overloads, U = D.map((F) => ri(w, F.returnType, F.argumentTypes));
            h[w] = [R, U, k], D.forEach((F, z) => {
              let ee = U[z];
              g[ee] = [F, k];
            });
          });
        });
        let b = e.methods || {}, x = Object.keys(b).reduce((I, v) => {
          let k = b[v], w = v === "$init" ? "<init>" : v;
          return k instanceof Array ? I.push(...k.map((R) => [w, R])) : I.push([w, k]), I;
        }, []), T = [];
        x.forEach(([I, v]) => {
          let k = Oe, w, R, D = [], U;
          if (typeof v == "function") {
            let te = h[I];
            if (te !== void 0 && Array.isArray(te)) {
              let [ce, Q, oe] = te;
              if (Q.length > 1) throw new Error(`More than one overload matching '${I}': signature must be specified`);
              delete g[Q[0]];
              let Y = ce.overloads[0];
              k = Y.type, w = Y.returnType, R = Y.argumentTypes, U = v;
              let ne = n.toReflectedMethod(oe, Y.handle, 0), Ae = s(n.handle, ne, i.getGenericExceptionTypes);
              D = Ir(n, Ae).map(Ge), n.deleteLocalRef(Ae), n.deleteLocalRef(ne);
            } else w = this._getType("void"), R = [], U = v;
          } else {
            if (v.isStatic && (k = Et), w = this._getType(v.returnType || "void"), R = (v.argumentTypes || []).map((Q) => this._getType(Q)), U = v.implementation, typeof U != "function") throw new Error("Expected a function implementation for method: " + I);
            let te = ri(I, w, R), ce = g[te];
            if (ce !== void 0) {
              let [Q, oe] = ce;
              delete g[te], k = Q.type, w = Q.returnType, R = Q.argumentTypes;
              let Y = n.toReflectedMethod(oe, Q.handle, 0), ne = s(n.handle, Y, i.getGenericExceptionTypes);
              D = Ir(n, ne).map(Ge), n.deleteLocalRef(ne), n.deleteLocalRef(Y);
            }
          }
          let F = w.name, z = R.map((te) => te.name), ee = "(" + z.join("") + ")" + F;
          p.push([I, F, z, D, k === Et ? uu : 0]), T.push([I, ee, k, w, R, U]);
        });
        let O = Object.keys(g);
        if (O.length > 0) throw new Error("Missing implementation for: " + O.join(", "));
        let M = $t.fromBuffer(Wo(f), this);
        try {
          M.load();
        } finally {
          M.file.delete();
        }
        let j = this.use(e.name), N = x.length;
        if (N > 0) {
          let I = 3 * yt, v = Memory.alloc(N * I), k = [], w = [];
          T.forEach(([U, F, z, ee, te, ce], Q) => {
            let oe = Memory.allocUtf8String(U), Y = Memory.allocUtf8String(F), ne = pi(U, j, z, ee, te, ce);
            v.add(Q * I).writePointer(oe), v.add(Q * I + yt).writePointer(Y), v.add(Q * I + 2 * yt).writePointer(ne), w.push(oe, Y), k.push(ne);
          });
          let R = j.$borrowClassHandle(n);
          r.push(R);
          let D = R.value;
          n.registerNatives(D, v, N), n.throwIfExceptionPending(), j.$nativeMethods = k;
        }
        return j;
      } finally {
        r.forEach((o) => {
          o.unref(n);
        });
      }
    }
    choose(e, n) {
      let r = G.getEnv(), { flavor: o } = K;
      if (o === "jvm") this._chooseObjectsJvm(e, r, n);
      else if (o === "art") {
        let i = K["art::gc::Heap::VisitObjects"] === void 0;
        if (i && K["art::gc::Heap::GetInstances"] === void 0) return this._chooseObjectsJvm(e, r, n);
        ye(G, r, (s) => {
          i ? this._chooseObjectsArtPreA12(e, r, s, n) : this._chooseObjectsArtLegacy(e, r, s, n);
        });
      } else this._chooseObjectsDalvik(e, r, n);
    }
    _chooseObjectsJvm(e, n, r) {
      let o = this.use(e), { jvmti: i } = K, s = 1, l = 3, a = o.$borrowClassHandle(n), c = int64(a.value.toString());
      try {
        let d = new NativeCallback((b, E, x, T) => (x.writeS64(c), s), "int", ["int64", "int64", "pointer", "pointer"]);
        i.iterateOverInstancesOfClass(a.value, l, d, a.value);
        let p = Memory.alloc(8);
        p.writeS64(c);
        let f = Memory.alloc(du), u = Memory.alloc(yt);
        i.getObjectsWithTags(1, p, f, u, NULL);
        let _ = f.readS32(), h = u.readPointer(), g = [];
        for (let b = 0; b !== _; b++) g.push(h.add(b * yt).readPointer());
        i.deallocate(h);
        try {
          for (let b of g) {
            let E = this.cast(b, o);
            if (r.onMatch(E) === "stop") break;
          }
          r.onComplete();
        } finally {
          g.forEach((b) => {
            n.deleteLocalRef(b);
          });
        }
      } finally {
        a.unref(n);
      }
    }
    _chooseObjectsArtPreA12(e, n, r, o) {
      let i = this.use(e), s = ft.$new(r, G), l, a = i.$borrowClassHandle(n);
      try {
        let f = K["art::JavaVMExt::DecodeGlobal"](K.vm, r, a.value);
        l = s.newHandle(f);
      } finally {
        a.unref(n);
      }
      let c = 0, d = pt.$new();
      K["art::gc::Heap::GetInstances"](K.artHeap, s, l, c, d);
      let p = d.handles.map((f) => n.newGlobalRef(f));
      d.$delete(), s.$delete();
      try {
        for (let f of p) {
          let u = this.cast(f, i);
          if (o.onMatch(u) === "stop") break;
        }
        o.onComplete();
      } finally {
        p.forEach((f) => {
          n.deleteGlobalRef(f);
        });
      }
    }
    _chooseObjectsArtLegacy(e, n, r, o) {
      let i = this.use(e), s = [], l = K["art::JavaVMExt::AddGlobalRef"], a = K.vm, c, d = i.$borrowClassHandle(n);
      try {
        c = K["art::JavaVMExt::DecodeGlobal"](a, r, d.value).toInt32();
      } finally {
        d.unref(n);
      }
      let p = sr(c, (f) => {
        s.push(l(a, r, f));
      });
      K["art::gc::Heap::VisitObjects"](K.artHeap, p, NULL);
      try {
        for (let f of s) {
          let u = this.cast(f, i);
          if (o.onMatch(u) === "stop") break;
        }
      } finally {
        s.forEach((f) => {
          n.deleteGlobalRef(f);
        });
      }
      o.onComplete();
    }
    _chooseObjectsDalvik(e, n, r) {
      let o = this.use(e);
      if (K.addLocalReference === null) {
        let s = Process.getModuleByName("libdvm.so"), l;
        switch (Process.arch) {
          case "arm":
            l = "2d e9 f0 41 05 46 15 4e 0c 46 7e 44 11 b3 43 68";
            break;
          case "ia32":
            l = "8d 64 24 d4 89 5c 24 1c 89 74 24 20 e8 ?? ?? ?? ?? ?? ?? ?? ?? ?? ?? 85 d2";
            break;
        }
        Memory.scan(s.base, s.size, l, { onMatch: (a, c) => {
          let d;
          if (Process.arch === "arm") a = a.or(1), d = new NativeFunction(a, "pointer", ["pointer", "pointer"]);
          else {
            let p = Memory.alloc(Process.pageSize);
            Memory.patchCode(p, 16, (f) => {
              let u = new X86Writer(f, { pc: p });
              u.putMovRegRegOffsetPtr("eax", "esp", 4), u.putMovRegRegOffsetPtr("edx", "esp", 8), u.putJmpAddress(a), u.flush();
            }), d = new NativeFunction(p, "pointer", ["pointer", "pointer"]), d._thunk = p;
          }
          return K.addLocalReference = d, G.perform((p) => {
            i(this, p);
          }), "stop";
        }, onError(a) {
        }, onComplete() {
          K.addLocalReference === null && r.onComplete();
        } });
      } else i(this, n);
      function i(s, l) {
        let { DVM_JNI_ENV_OFFSET_SELF: a } = Bt, c = l.handle.add(a).readPointer(), d, p = o.$borrowClassHandle(l);
        try {
          d = K.dvmDecodeIndirectRef(c, p.value);
        } finally {
          p.unref(l);
        }
        let f = d.toMatchPattern(), u = K.dvmHeapSourceGetBase(), h = K.dvmHeapSourceGetLimit().sub(u).toInt32();
        Memory.scan(u, h, f, { onMatch: (g, b) => {
          K.dvmIsValidObject(g) && G.perform((E) => {
            let x = E.handle.add(a).readPointer(), T, O = K.addLocalReference(x, g);
            try {
              T = s.cast(O, o);
            } finally {
              E.deleteLocalRef(O);
            }
            if (r.onMatch(T) === "stop") return "stop";
          });
        }, onError(g) {
        }, onComplete() {
          r.onComplete();
        } });
      }
    }
    openClassFile(e) {
      return new $t(e, null, this);
    }
    _getType(e, n = true) {
      return _r(e, n, this);
    }
  };
  function pu() {
    return function(t8, e, n, r) {
      return Cr.call(this, t8, e, n, r);
    };
  }
  function Cr(t8, e, n, r = true) {
    if (t8 !== null) if (r) {
      let o = n.newGlobalRef(t8);
      this.$h = o, this.$r = Script.bindWeak(this, G.makeHandleDestructor(o));
    } else this.$h = t8, this.$r = null;
    else this.$h = null, this.$r = null;
    return this.$t = e, new Proxy(this, li);
  }
  li = { has(t8, e) {
    return e in t8 ? true : t8.$has(e);
  }, get(t8, e, n) {
    if (typeof e != "string" || e.startsWith("$") || e === "class") return t8[e];
    let r = t8.$find(e);
    return r !== null ? r(n) : t8[e];
  }, set(t8, e, n, r) {
    return t8[e] = n, true;
  }, ownKeys(t8) {
    return t8.$list();
  }, getOwnPropertyDescriptor(t8, e) {
    return Object.prototype.hasOwnProperty.call(t8, e) ? Object.getOwnPropertyDescriptor(t8, e) : { writable: false, configurable: true, enumerable: true };
  } };
  Object.defineProperties(Cr.prototype, { [Symbol.for("new")]: { enumerable: false, get() {
    return this.$getCtor("allocAndInit");
  } }, $new: { enumerable: true, get() {
    return this[Symbol.for("new")];
  } }, [Symbol.for("alloc")]: { enumerable: false, value() {
    let t8 = G.getEnv(), e = this.$borrowClassHandle(t8);
    try {
      let n = t8.allocObject(e.value);
      return this.$f.cast(n, this);
    } finally {
      e.unref(t8);
    }
  } }, $alloc: { enumerable: true, get() {
    return this[Symbol.for("alloc")];
  } }, [Symbol.for("init")]: { enumerable: false, get() {
    return this.$getCtor("initOnly");
  } }, $init: { enumerable: true, get() {
    return this[Symbol.for("init")];
  } }, [Symbol.for("dispose")]: { enumerable: false, value() {
    let t8 = this.$r;
    t8 !== null && (this.$r = null, Script.unbindWeak(t8)), this.$h !== null && (this.$h = void 0);
  } }, $dispose: { enumerable: true, get() {
    return this[Symbol.for("dispose")];
  } }, [Symbol.for("clone")]: { enumerable: false, value(t8) {
    let e = this.$C;
    return new e(this.$h, this.$t, t8);
  } }, $clone: { value(t8) {
    return this[Symbol.for("clone")](t8);
  } }, [Symbol.for("class")]: { enumerable: false, get() {
    let t8 = G.getEnv(), e = this.$borrowClassHandle(t8);
    try {
      let n = this.$f;
      return n.cast(e.value, n.use("java.lang.Class"));
    } finally {
      e.unref(t8);
    }
  } }, class: { enumerable: true, get() {
    return this[Symbol.for("class")];
  } }, [Symbol.for("className")]: { enumerable: false, get() {
    let t8 = this.$h;
    return t8 === null ? this.$n : G.getEnv().getObjectClassName(t8);
  } }, $className: { enumerable: true, get() {
    return this[Symbol.for("className")];
  } }, [Symbol.for("ownMembers")]: { enumerable: false, get() {
    return this.$l.list();
  } }, $ownMembers: { enumerable: true, get() {
    return this[Symbol.for("ownMembers")];
  } }, [Symbol.for("super")]: { enumerable: false, get() {
    let t8 = G.getEnv(), e = this.$s.$C;
    return new e(this.$h, si, t8);
  } }, $super: { enumerable: true, get() {
    return this[Symbol.for("super")];
  } }, [Symbol.for("s")]: { enumerable: false, get() {
    let t8 = Object.getPrototypeOf(this), e = t8.$_s;
    if (e === void 0) {
      let n = G.getEnv(), r = this.$borrowClassHandle(n);
      try {
        let o = n.getSuperclass(r.value);
        if (o.isNull()) e = null;
        else try {
          let i = n.getClassName(o), s = t8.$f;
          if (e = s._getUsedClass(i), e === void 0) try {
            let l = mu(this);
            e = s._make(i, l, n);
          } finally {
            s._setUsedClass(i, e);
          }
        } finally {
          n.deleteLocalRef(o);
        }
      } finally {
        r.unref(n);
      }
      t8.$_s = e;
    }
    return e;
  } }, $s: { get() {
    return this[Symbol.for("s")];
  } }, [Symbol.for("isSameObject")]: { enumerable: false, value(t8) {
    return G.getEnv().isSameObject(t8.$h, this.$h);
  } }, $isSameObject: { value(t8) {
    return this[Symbol.for("isSameObject")](t8);
  } }, [Symbol.for("getCtor")]: { enumerable: false, value(t8) {
    let e = this.$c, n = e[0];
    if (n === null) {
      let r = G.getEnv(), o = this.$borrowClassHandle(r);
      try {
        n = gu(o.value, this.$w, r), e[0] = n;
      } finally {
        o.unref(r);
      }
    }
    return n[t8];
  } }, $getCtor: { value(t8) {
    return this[Symbol.for("getCtor")](t8);
  } }, [Symbol.for("borrowClassHandle")]: { enumerable: false, value(t8) {
    let e = this.$n, n = this.$f._classHandles, r = n.get(e);
    return r === void 0 && (r = new Ar(this.$gch(t8), t8), n.set(e, r, t8)), r.ref();
  } }, $borrowClassHandle: { value(t8) {
    return this[Symbol.for("borrowClassHandle")](t8);
  } }, [Symbol.for("copyClassHandle")]: { enumerable: false, value(t8) {
    let e = this.$borrowClassHandle(t8);
    try {
      return t8.newLocalRef(e.value);
    } finally {
      e.unref(t8);
    }
  } }, $copyClassHandle: { value(t8) {
    return this[Symbol.for("copyClassHandle")](t8);
  } }, [Symbol.for("getHandle")]: { enumerable: false, value(t8) {
    let e = this.$h;
    if (e === void 0) throw new Error("Wrapper is disposed; perhaps it was borrowed from a hook instead of calling Java.retain() to make a long-lived wrapper?");
    return e;
  } }, $getHandle: { value(t8) {
    return this[Symbol.for("getHandle")](t8);
  } }, [Symbol.for("list")]: { enumerable: false, value() {
    let t8 = this.$s, e = t8 !== null ? t8.$list() : [], n = this.$l;
    return Array.from(new Set(e.concat(n.list())));
  } }, $list: { get() {
    return this[Symbol.for("list")];
  } }, [Symbol.for("has")]: { enumerable: false, value(t8) {
    if (this.$m.has(t8) || this.$l.has(t8)) return true;
    let r = this.$s;
    return !!(r !== null && r.$has(t8));
  } }, $has: { value(t8) {
    return this[Symbol.for("has")](t8);
  } }, [Symbol.for("find")]: { enumerable: false, value(t8) {
    let e = this.$m, n = e.get(t8);
    if (n !== void 0) return n;
    let o = this.$l.find(t8);
    if (o !== null) {
      let s = G.getEnv(), l = this.$borrowClassHandle(s);
      try {
        n = bu(t8, o, l.value, this.$w, s);
      } finally {
        l.unref(s);
      }
      return e.set(t8, n), n;
    }
    let i = this.$s;
    return i !== null ? i.$find(t8) : null;
  } }, $find: { value(t8) {
    return this[Symbol.for("find")](t8);
  } }, [Symbol.for("toJSON")]: { enumerable: false, value() {
    let t8 = this.$n;
    if (this.$h === null) return `<class: ${t8}>`;
    let n = this.$className;
    return t8 === n ? `<instance: ${t8}>` : `<instance: ${t8}, $className: ${n}>`;
  } }, toJSON: { get() {
    return this[Symbol.for("toJSON")];
  } } });
  function Ar(t8, e) {
    this.value = e.newGlobalRef(t8), e.deleteLocalRef(t8), this.refs = 1;
  }
  Ar.prototype.ref = function() {
    return this.refs++, this;
  };
  Ar.prototype.unref = function(t8) {
    --this.refs === 0 && t8.deleteGlobalRef(this.value);
  };
  function fu(t8, e) {
    t8.unref(e);
  }
  function hu(t8) {
    let e = t8.replace(/\./g, "/");
    return function(n) {
      let r = Ht();
      hi(r);
      try {
        return n.findClass(e);
      } finally {
        _i(r);
      }
    };
  }
  function _u(t8, e, n) {
    return br === null && (ni = n.vaMethod("pointer", ["pointer"]), br = e.loadClass.overload("java.lang.String").handle), n = null, function(r) {
      let o = r.newStringUtf(t8), i = Ht();
      hi(i);
      try {
        let s = ni(r.handle, e.$h, br, o);
        return r.throwIfExceptionPending(), s;
      } finally {
        _i(i), r.deleteLocalRef(o);
      }
    };
  }
  function mu(t8) {
    return function(e) {
      let n = t8.$borrowClassHandle(e);
      try {
        return e.getSuperclass(n.value);
      } finally {
        n.unref(e);
      }
    };
  }
  function gu(t8, e, n) {
    let { $n: r, $f: o } = e, i = Mu(r), s = n.javaLangClass(), l = n.javaLangReflectConstructor(), a = n.vaMethod("pointer", []), c = n.vaMethod("uint8", []), d = [], p = [], f = o._getType(r, false), u = o._getType("void", false), _ = a(n.handle, t8, s.getDeclaredConstructors);
    try {
      let h = n.getArrayLength(_);
      if (h !== 0) for (let g = 0; g !== h; g++) {
        let b, E, x = n.getObjectArrayElement(_, g);
        try {
          b = n.fromReflectedMethod(x), E = a(n.handle, x, l.getGenericParameterTypes);
        } finally {
          n.deleteLocalRef(x);
        }
        let T;
        try {
          T = Ir(n, E).map((O) => o._getType(O));
        } finally {
          n.deleteLocalRef(E);
        }
        d.push(et(i, e, yr, b, f, T, n)), p.push(et(i, e, Oe, b, u, T, n));
      }
      else {
        if (c(n.handle, t8, s.isInterface)) throw new Error("cannot instantiate an interface");
        let b = n.javaLangObject(), E = n.getMethodId(b, "<init>", "()V");
        d.push(et(i, e, yr, E, f, [], n)), p.push(et(i, e, Oe, E, u, [], n));
      }
    } finally {
      n.deleteLocalRef(_);
    }
    if (p.length === 0) throw new Error("no supported overloads");
    return { allocAndInit: vr(d), initOnly: vr(p) };
  }
  function bu(t8, e, n, r, o) {
    return e.startsWith("m") ? yu(t8, e, n, r, o) : Lu(t8, e, n, r, o);
  }
  function yu(t8, e, n, r, o) {
    let { $f: i } = r, s = e.split(":").slice(1), l = o.javaLangReflectMethod(), a = o.vaMethod("pointer", []), c = o.vaMethod("uint8", []), d = s.map((f) => {
      let u = f[0] === "s" ? Et : Oe, _ = ptr(f.substr(1)), h, g = [], b = o.toReflectedMethod(n, _, u === Et ? 1 : 0);
      try {
        let E = !!c(o.handle, b, l.isVarArgs), x = a(o.handle, b, l.getGenericReturnType);
        o.throwIfExceptionPending();
        try {
          h = i._getType(o.getTypeName(x));
        } finally {
          o.deleteLocalRef(x);
        }
        let T = a(o.handle, b, l.getParameterTypes);
        try {
          let O = o.getArrayLength(T);
          for (let M = 0; M !== O; M++) {
            let j = o.getObjectArrayElement(T, M), N;
            try {
              N = E && M === O - 1 ? o.getArrayTypeName(j) : o.getTypeName(j);
            } finally {
              o.deleteLocalRef(j);
            }
            let I = i._getType(N);
            g.push(I);
          }
        } finally {
          o.deleteLocalRef(T);
        }
      } catch {
        return null;
      } finally {
        o.deleteLocalRef(b);
      }
      return et(t8, r, u, _, h, g, o);
    }).filter((f) => f !== null);
    if (d.length === 0) throw new Error("No supported overloads");
    t8 === "valueOf" && Cu(d);
    let p = vr(d);
    return function(f) {
      return p;
    };
  }
  function vr(t8) {
    let e = Eu();
    return Object.setPrototypeOf(e, ci), e._o = t8, e;
  }
  function Eu() {
    let t8 = function() {
      return t8.invoke(this, arguments);
    };
    return t8;
  }
  ci = Object.create(Function.prototype, { overloads: { enumerable: true, get() {
    return this._o;
  } }, overload: { value(...t8) {
    let e = this._o, n = t8.length, r = t8.join(":");
    for (let o = 0; o !== e.length; o++) {
      let i = e[o], { argumentTypes: s } = i;
      if (s.length !== n) continue;
      if (s.map((a) => a.className).join(":") === r) return i;
    }
    Sr(this.methodName, this.overloads, "specified argument types do not match any of:");
  } }, methodName: { enumerable: true, get() {
    return this._o[0].methodName;
  } }, holder: { enumerable: true, get() {
    return this._o[0].holder;
  } }, type: { enumerable: true, get() {
    return this._o[0].type;
  } }, handle: { enumerable: true, get() {
    return $e(this), this._o[0].handle;
  } }, implementation: { enumerable: true, get() {
    return $e(this), this._o[0].implementation;
  }, set(t8) {
    $e(this), this._o[0].implementation = t8;
  } }, returnType: { enumerable: true, get() {
    return $e(this), this._o[0].returnType;
  } }, argumentTypes: { enumerable: true, get() {
    return $e(this), this._o[0].argumentTypes;
  } }, canInvokeWith: { enumerable: true, get(t8) {
    return $e(this), this._o[0].canInvokeWith;
  } }, clone: { enumerable: true, value(t8) {
    return $e(this), this._o[0].clone(t8);
  } }, invoke: { value(t8, e) {
    let n = this._o, r = t8.$h !== null;
    for (let o = 0; o !== n.length; o++) {
      let i = n[o];
      if (i.canInvokeWith(e)) {
        if (i.type === Oe && !r) {
          let s = this.methodName;
          if (s === "toString") return `<class: ${t8.$n}>`;
          throw new Error(s + ": cannot call instance method without an instance");
        }
        return i.apply(t8, e);
      }
    }
    if (this.methodName === "toString") return `<class: ${t8.$n}>`;
    Sr(this.methodName, this.overloads, "argument types do not match any of:");
  } } });
  function ri(t8, e, n) {
    return `${e.className} ${t8}(${n.map((r) => r.className).join(", ")})`;
  }
  function $e(t8) {
    let e = t8._o;
    e.length > 1 && Sr(e[0].methodName, e, "has more than one overload, use .overload(<signature>) to choose from:");
  }
  function Sr(t8, e, n) {
    let o = e.slice().sort((i, s) => i.argumentTypes.length - s.argumentTypes.length).map((i) => i.argumentTypes.length > 0 ? ".overload('" + i.argumentTypes.map((l) => l.className).join("', '") + "')" : ".overload()");
    throw new Error(`${t8}(): ${n}
	${o.join(`
	`)}`);
  }
  function et(t8, e, n, r, o, i, s, l) {
    let a = o.type, c = i.map((f) => f.type);
    s === null && (s = G.getEnv());
    let d, p;
    return n === Oe ? (d = s.vaMethod(a, c, l), p = s.nonvirtualVaMethod(a, c, l)) : n === Et ? (d = s.staticVaMethod(a, c, l), p = d) : (d = s.constructor(c, l), p = d), vu([t8, e, n, r, o, i, d, p]);
  }
  function vu(t8) {
    let e = Su();
    return Object.setPrototypeOf(e, di), e._p = t8, e;
  }
  function Su() {
    let t8 = function() {
      return t8.invoke(this, arguments);
    };
    return t8;
  }
  di = Object.create(Function.prototype, { methodName: { enumerable: true, get() {
    return this._p[0];
  } }, holder: { enumerable: true, get() {
    return this._p[1];
  } }, type: { enumerable: true, get() {
    return this._p[2];
  } }, handle: { enumerable: true, get() {
    return this._p[3];
  } }, implementation: { enumerable: true, get() {
    let t8 = this._r;
    return t8 !== void 0 ? t8 : null;
  }, set(t8) {
    let e = this._p, n = e[1];
    if (e[2] === yr) throw new Error("Reimplementing $new is not possible; replace implementation of $init instead");
    let o = this._r;
    if (o !== void 0 && (n.$f._patchedMethods.delete(this), o._m.revert(G), this._r = void 0), t8 !== null) {
      let [i, s, l, a, c, d] = e, p = pi(i, s, l, c, d, t8, this), f = ii(a);
      p._m = f, this._r = p, f.replace(p, l === Oe, d, G, K), n.$f._patchedMethods.add(this);
    }
  } }, returnType: { enumerable: true, get() {
    return this._p[4];
  } }, argumentTypes: { enumerable: true, get() {
    return this._p[5];
  } }, canInvokeWith: { enumerable: true, value(t8) {
    let e = this._p[5];
    return t8.length !== e.length ? false : e.every((n, r) => n.isCompatible(t8[r]));
  } }, clone: { enumerable: true, value(t8) {
    let e = this._p.slice(0, 6);
    return et(...e, null, t8);
  } }, invoke: { value(t8, e) {
    let n = G.getEnv(), r = this._p, o = r[2], i = r[4], s = r[5], l = this._r, a = o === Oe, c = e.length, d = 2 + c;
    n.pushLocalFrame(d);
    let p = null;
    try {
      let f;
      a ? f = t8.$getHandle() : (p = t8.$borrowClassHandle(n), f = p.value);
      let u, _ = t8.$t;
      l === void 0 ? u = r[3] : (u = l._m.resolveTarget(t8, a, n, K), ai && l._c.has(Ht()) && (_ = si));
      let h = [n.handle, f, u];
      for (let E = 0; E !== c; E++) h.push(s[E].toJni(e[E], n));
      let g;
      _ === Gt ? g = r[6] : (g = r[7], a && h.splice(2, 0, t8.$copyClassHandle(n)));
      let b = g.apply(null, h);
      return n.throwIfExceptionPending(), i.fromJni(b, n, true);
    } finally {
      p !== null && p.unref(n), n.popLocalFrame(NULL);
    }
  } }, toString: { enumerable: true, value() {
    return `function ${this.methodName}(${this.argumentTypes.map((t8) => t8.className).join(", ")}): ${this.returnType.className}`;
  } } });
  function pi(t8, e, n, r, o, i, s = null) {
    let l = /* @__PURE__ */ new Set(), a = wu([t8, e, n, r, o, i, s, l]), c = new NativeCallback(a, r.type, ["pointer", "pointer"].concat(o.map((d) => d.type)));
    return c._c = l, c;
  }
  function wu(t8) {
    return function() {
      return Iu(arguments, t8);
    };
  }
  function Iu(t8, e) {
    let n = new y(t8[0], G), [r, o, i, s, l, a, c, d] = e, p = [], f;
    if (i === Oe) {
      let h = o.$C;
      f = new h(t8[1], Gt, n, false);
    } else f = o;
    let u = Ht();
    n.pushLocalFrame(3);
    let _ = true;
    G.link(u, n);
    try {
      d.add(u);
      let h;
      c === null || !tt.has(u) ? h = a : h = c;
      let g = [], b = t8.length - 2;
      for (let T = 0; T !== b; T++) {
        let M = l[T].fromJni(t8[2 + T], n, false);
        g.push(M), p.push(M);
      }
      let E = h.apply(f, g);
      if (!s.isCompatible(E)) throw new Error(`Implementation for ${r} expected return value compatible with ${s.className}`);
      let x = s.toJni(E, n);
      return s.type === "pointer" && (x = n.popLocalFrame(x), _ = false, p.push(E)), x;
    } catch (h) {
      let g = h.$h;
      return g !== void 0 ? n.throw(g) : Script.nextTick(() => {
        throw h;
      }), s.defaultValue;
    } finally {
      G.unlink(u), _ && n.popLocalFrame(NULL), d.delete(u), p.forEach((h) => {
        if (h === null) return;
        let g = h.$dispose;
        g !== void 0 && g.call(h);
      });
    }
  }
  function Cu(t8) {
    let { holder: e, type: n } = t8[0];
    t8.some((o) => o.type === n && o.argumentTypes.length === 0) || t8.push(Au([e, n]));
  }
  function Au(t8) {
    let e = Tu();
    return Object.setPrototypeOf(e, ui), e._p = t8, e;
  }
  function Tu() {
    return function() {
      return this;
    };
  }
  ui = Object.create(Function.prototype, { methodName: { enumerable: true, get() {
    return "valueOf";
  } }, holder: { enumerable: true, get() {
    return this._p[0];
  } }, type: { enumerable: true, get() {
    return this._p[1];
  } }, handle: { enumerable: true, get() {
    return NULL;
  } }, implementation: { enumerable: true, get() {
    return null;
  }, set(t8) {
  } }, returnType: { enumerable: true, get() {
    let t8 = this.holder;
    return t8.$f.use(t8.$n);
  } }, argumentTypes: { enumerable: true, get() {
    return [];
  } }, canInvokeWith: { enumerable: true, value(t8) {
    return t8.length === 0;
  } }, clone: { enumerable: true, value(t8) {
    throw new Error("Invalid operation");
  } } });
  function Lu(t8, e, n, r, o) {
    let i = e[2] === "s" ? gr : Er, s = ptr(e.substr(3)), { $f: l } = r, a, c = o.toReflectedField(n, s, i === gr ? 1 : 0);
    try {
      a = o.vaMethod("pointer", [])(o.handle, c, o.javaLangReflectField().getGenericType), o.throwIfExceptionPending();
    } finally {
      o.deleteLocalRef(c);
    }
    let d;
    try {
      d = l._getType(o.getTypeName(a));
    } finally {
      o.deleteLocalRef(a);
    }
    let p, f, u = d.type;
    return i === gr ? (p = o.getStaticField(u), f = o.setStaticField(u)) : (p = o.getField(u), f = o.setField(u)), xu([i, d, s, p, f]);
  }
  function xu(t8) {
    return function(e) {
      return new fi([e].concat(t8));
    };
  }
  function fi(t8) {
    this._p = t8;
  }
  Object.defineProperties(fi.prototype, { value: { enumerable: true, get() {
    let [t8, e, n, r, o] = this._p, i = G.getEnv();
    i.pushLocalFrame(4);
    let s = null;
    try {
      let l;
      if (e === Er) {
        if (l = t8.$getHandle(), l === null) throw new Error("Cannot access an instance field without an instance");
      } else s = t8.$borrowClassHandle(i), l = s.value;
      let a = o(i.handle, l, r);
      return i.throwIfExceptionPending(), n.fromJni(a, i, true);
    } finally {
      s !== null && s.unref(i), i.popLocalFrame(NULL);
    }
  }, set(t8) {
    let [e, n, r, o, , i] = this._p, s = G.getEnv();
    s.pushLocalFrame(4);
    let l = null;
    try {
      let a;
      if (n === Er) {
        if (a = e.$getHandle(), a === null) throw new Error("Cannot access an instance field without an instance");
      } else l = e.$borrowClassHandle(s), a = l.value;
      if (!r.isCompatible(t8)) throw new Error(`Expected value compatible with ${r.className}`);
      let c = r.toJni(t8, s);
      i(s.handle, a, o, c), s.throwIfExceptionPending();
    } finally {
      l !== null && l.unref(s), s.popLocalFrame(NULL);
    }
  } }, holder: { enumerable: true, get() {
    return this._p[0];
  } }, fieldType: { enumerable: true, get() {
    return this._p[1];
  } }, fieldReturnType: { enumerable: true, get() {
    return this._p[2];
  } }, toString: { enumerable: true, value() {
    let t8 = `Java.Field{holder: ${this.holder}, fieldType: ${this.fieldType}, fieldReturnType: ${this.fieldReturnType}, value: ${this.value}}`;
    return t8.length < 200 ? t8 : `Java.Field{
	holder: ${this.holder},
	fieldType: ${this.fieldType},
	fieldReturnType: ${this.fieldReturnType},
	value: ${this.value},
}`.split(`
`).map((n) => {
      if (n.length <= 200) return n;
      let r = n.indexOf(" "), o = r === -1 ? 200 : r + 1;
      return n.slice(0, o) + "...,";
    }).join(`
`);
  } } });
  var $t = class t7 {
    static fromBuffer(e, n) {
      let r = oi(n), o = r.getCanonicalPath().toString(), i = new File(o, "w");
      return i.write(e.buffer), i.close(), Nu(o, n), new t7(o, r, n);
    }
    constructor(e, n, r) {
      this.path = e, this.file = n, this._factory = r;
    }
    load() {
      let { _factory: e } = this, { codeCacheDir: n } = e, r = e.use("dalvik.system.DexClassLoader"), o = e.use("java.io.File"), i = this.file;
      if (i === null && (i = e.use("java.io.File").$new(this.path)), !i.exists()) throw new Error("File not found");
      o.$new(n).mkdirs(), e.loader = r.$new(i.getCanonicalPath(), n, null, e.loader), G.preventDetachDueToClassLoader();
    }
    getClassNames() {
      let { _factory: e } = this, n = e.use("dalvik.system.DexFile"), r = oi(e), o = n.loadDex(this.path, r.getCanonicalPath(), 0), i = [], s = o.entries();
      for (; s.hasMoreElements(); ) i.push(s.nextElement().toString());
      return i;
    }
  };
  function oi(t8) {
    let { cacheDir: e, tempFileNaming: n } = t8, r = t8.use("java.io.File"), o = r.$new(e);
    return o.mkdirs(), r.createTempFile(n.prefix, n.suffix + ".dex", o);
  }
  function Nu(t8, e) {
    e.use("java.io.File").$new(t8).setWritable(false, false);
  }
  function ku() {
    switch (_e.state) {
      case "empty": {
        _e.state = "pending";
        let t8 = _e.factories[0], e = t8.use("java.util.HashMap"), n = t8.use("java.lang.Integer");
        _e.loaders = e.$new(), _e.Integer = n;
        let r = t8.loader;
        return r !== null && wr(t8, r), _e.state = "ready", _e;
      }
      case "pending":
        do
          Thread.sleep(0.05);
        while (_e.state === "pending");
        return _e;
      case "ready":
        return _e;
    }
  }
  function wr(t8, e) {
    let { factories: n, loaders: r, Integer: o } = _e, i = o.$new(n.indexOf(t8));
    r.put(e, i);
    for (let s = e.getParent(); s !== null && !r.containsKey(s); s = s.getParent()) r.put(s, i);
  }
  function hi(t8) {
    let e = tt.get(t8);
    e === void 0 && (e = 0), e++, tt.set(t8, e);
  }
  function _i(t8) {
    let e = tt.get(t8);
    if (e === void 0) throw new Error(`Thread ${t8} is not ignored`);
    e--, e === 0 ? tt.delete(t8) : tt.set(t8, e);
  }
  function Mu(t8) {
    return t8.slice(t8.lastIndexOf(".") + 1);
  }
  function Ir(t8, e) {
    let n = [], r = t8.getArrayLength(e);
    for (let o = 0; o !== r; o++) {
      let i = t8.getObjectArrayElement(e, o);
      try {
        n.push(t8.getTypeName(i));
      } finally {
        t8.deleteLocalRef(i);
      }
    }
    return n;
  }
  function ju(t8) {
    let e = t8.split(".");
    return e[e.length - 1] + ".java";
  }
  var Ou = 4;
  var mi = Process.pointerSize;
  var Lr = class {
    ACC_PUBLIC = 1;
    ACC_PRIVATE = 2;
    ACC_PROTECTED = 4;
    ACC_STATIC = 8;
    ACC_FINAL = 16;
    ACC_SYNCHRONIZED = 32;
    ACC_BRIDGE = 64;
    ACC_VARARGS = 128;
    ACC_NATIVE = 256;
    ACC_ABSTRACT = 1024;
    ACC_STRICT = 2048;
    ACC_SYNTHETIC = 4096;
    constructor() {
      this.classFactory = null, this.ClassFactory = Fe, this.vm = null, this.api = null, this._initialized = false, this._apiError = null, this._wakeupHandler = null, this._pollListener = null, this._pendingMainOps = [], this._pendingVmOps = [], this._cachedIsAppProcess = null;
      try {
        this._tryInitialize();
      } catch {
      }
    }
    _tryInitialize() {
      if (this._initialized) return true;
      if (this._apiError !== null) throw this._apiError;
      let e;
      try {
        e = mt(), this.api = e;
      } catch (r) {
        throw this._apiError = r, r;
      }
      if (e === null) return false;
      let n = new Le(e);
      return this.vm = n, Qo(n), Fe._initialize(n, e), this.classFactory = new Fe(), this._initialized = true, true;
    }
    _dispose() {
      if (this.api === null) return;
      let { vm: e } = this;
      e.perform((n) => {
        Fe._disposeAll(n), y.dispose(n);
      }), Script.nextTick(() => {
        Le.dispose(e);
      });
    }
    get available() {
      return this._tryInitialize();
    }
    get androidVersion() {
      return ht();
    }
    synchronized(e, n) {
      let { $h: r = e } = e;
      if (!(r instanceof NativePointer)) throw new Error("Java.synchronized: the first argument `obj` must be either a pointer or a Java instance");
      let o = this.vm.getEnv();
      he("VM::MonitorEnter", o.monitorEnter(r));
      try {
        n();
      } finally {
        o.monitorExit(r);
      }
    }
    enumerateLoadedClasses(e) {
      this._checkAvailable();
      let { flavor: n } = this.api;
      n === "jvm" ? this._enumerateLoadedClassesJvm(e) : n === "art" ? this._enumerateLoadedClassesArt(e) : this._enumerateLoadedClassesDalvik(e);
    }
    enumerateLoadedClassesSync() {
      let e = [];
      return this.enumerateLoadedClasses({ onMatch(n) {
        e.push(n);
      }, onComplete() {
      } }), e;
    }
    enumerateClassLoaders(e) {
      this._checkAvailable();
      let { flavor: n } = this.api;
      if (n === "jvm") this._enumerateClassLoadersJvm(e);
      else if (n === "art") this._enumerateClassLoadersArt(e);
      else throw new Error("Enumerating class loaders is not supported on Dalvik");
    }
    enumerateClassLoadersSync() {
      let e = [];
      return this.enumerateClassLoaders({ onMatch(n) {
        e.push(n);
      }, onComplete() {
      } }), e;
    }
    _enumerateLoadedClassesJvm(e) {
      let { api: n, vm: r } = this, { jvmti: o } = n, i = r.getEnv(), s = Memory.alloc(Ou), l = Memory.alloc(mi);
      o.getLoadedClasses(s, l);
      let a = s.readS32(), c = l.readPointer(), d = [];
      for (let p = 0; p !== a; p++) d.push(c.add(p * mi).readPointer());
      o.deallocate(c);
      try {
        for (let p of d) {
          let f = i.getClassName(p);
          e.onMatch(f, p);
        }
        e.onComplete();
      } finally {
        d.forEach((p) => {
          i.deleteLocalRef(p);
        });
      }
    }
    _enumerateClassLoadersJvm(e) {
      this.choose("java.lang.ClassLoader", e);
    }
    _enumerateLoadedClassesArt(e) {
      let { vm: n, api: r } = this, o = n.getEnv(), i = r["art::JavaVMExt::AddGlobalRef"], { vm: s } = r;
      ye(n, o, (l) => {
        let a = Kn((c) => {
          let d = i(s, l, c);
          try {
            let p = o.getClassName(d);
            e.onMatch(p, d);
          } finally {
            o.deleteGlobalRef(d);
          }
          return true;
        });
        r["art::ClassLinker::VisitClasses"](r.artClassLinker.address, a);
      }), e.onComplete();
    }
    _enumerateClassLoadersArt(e) {
      let { classFactory: n, vm: r, api: o } = this, i = r.getEnv(), s = o["art::ClassLinker::VisitClassLoaders"];
      if (s === void 0) throw new Error("This API is only available on Android >= 7.0");
      let l = n.use("java.lang.ClassLoader"), a = [], c = o["art::JavaVMExt::AddGlobalRef"], { vm: d } = o;
      ye(r, i, (p) => {
        let f = Qn((u) => (a.push(c(d, p, u)), true));
        Wn(() => {
          s(o.artClassLinker.address, f);
        });
      });
      try {
        a.forEach((p) => {
          let f = n.cast(p, l);
          e.onMatch(f);
        });
      } finally {
        a.forEach((p) => {
          i.deleteGlobalRef(p);
        });
      }
      e.onComplete();
    }
    _enumerateLoadedClassesDalvik(e) {
      let { api: n } = this, r = ptr("0xcbcacccd"), o = 172, i = 8, l = n.gDvm.add(o).readPointer(), a = l.readS32(), d = l.add(12).readPointer(), p = a * i;
      for (let f = 0; f < p; f += i) {
        let _ = d.add(f).add(4).readPointer();
        if (_.isNull() || _.equals(r)) continue;
        let g = _.add(24).readPointer().readUtf8String();
        if (g.startsWith("L")) {
          let b = g.substring(1, g.length - 1).replace(/\//g, ".");
          e.onMatch(b);
        }
      }
      e.onComplete();
    }
    enumerateMethods(e) {
      let { classFactory: n } = this, r = this.vm.getEnv(), o = n.use("java.lang.ClassLoader");
      return Je.enumerateMethods(e, this.api, r).map((i) => {
        let s = i.loader;
        return i.loader = s !== null ? n.wrap(s, o, r) : null, i;
      });
    }
    scheduleOnMainThread(e) {
      this.performNow(() => {
        this._pendingMainOps.push(e);
        let { _wakeupHandler: n } = this;
        if (n === null) {
          let { classFactory: r } = this, o = r.use("android.os.Handler"), i = r.use("android.os.Looper");
          n = o.$new(i.getMainLooper()), this._wakeupHandler = n;
        }
        this._pollListener === null && (this._pollListener = Interceptor.attach(Process.getModuleByName("libc.so").getExportByName("epoll_wait"), this._makePollHook()), Interceptor.flush()), n.sendEmptyMessage(1);
      });
    }
    _makePollHook() {
      let e = Process.id, { _pendingMainOps: n } = this;
      return function() {
        if (this.threadId !== e) return;
        let r;
        for (; (r = n.shift()) !== void 0; ) try {
          r();
        } catch (o) {
          Script.nextTick(() => {
            throw o;
          });
        }
      };
    }
    perform(e) {
      if (this._checkAvailable(), !this._isAppProcess() || this.classFactory.loader !== null) try {
        this.vm.perform(e);
      } catch (n) {
        Script.nextTick(() => {
          throw n;
        });
      }
      else this._pendingVmOps.push(e), this._pendingVmOps.length === 1 && this._performPendingVmOpsWhenReady();
    }
    performNow(e) {
      return this._checkAvailable(), this.vm.perform(() => {
        let { classFactory: n } = this;
        if (this._isAppProcess() && n.loader === null) {
          let o = n.use("android.app.ActivityThread").currentApplication();
          o !== null && Tr(n, o);
        }
        return e();
      });
    }
    _performPendingVmOpsWhenReady() {
      this.vm.perform(() => {
        let { classFactory: e } = this, n = e.use("android.app.ActivityThread"), r = n.currentApplication();
        if (r !== null) {
          Tr(e, r), this._performPendingVmOps();
          return;
        }
        let o = this, i = false, s = "early", l = n.handleBindApplication;
        l.implementation = function(p) {
          if (p.instrumentationName.value !== null) {
            s = "late";
            let u = e.use("android.app.LoadedApk").makeApplication;
            u.implementation = function(_, h) {
              return i || (i = true, gi(e, this), o._performPendingVmOps()), u.apply(this, arguments);
            };
          }
          l.apply(this, arguments);
        };
        let c = n.getPackageInfo.overloads.map((p) => [p.argumentTypes.length, p]).sort(([p], [f]) => f - p).map(([p, f]) => f)[0];
        c.implementation = function(...p) {
          let f = c.call(this, ...p);
          return !i && s === "early" && (i = true, gi(e, f), o._performPendingVmOps()), f;
        };
        let d = () => {
          o.vm.perform(() => {
            let p = n.currentApplication();
            if (!i) {
              if (p === null) {
                setTimeout(d, 50);
                return;
              }
              i = true, Tr(e, p), o._performPendingVmOps();
            }
          });
        };
        setTimeout(d, 50);
      });
    }
    _performPendingVmOps() {
      let { vm: e, _pendingVmOps: n } = this, r;
      for (; (r = n.shift()) !== void 0; ) try {
        e.perform(r);
      } catch (o) {
        Script.nextTick(() => {
          throw o;
        });
      }
    }
    use(e, n) {
      return this.classFactory.use(e, n);
    }
    openClassFile(e) {
      return this.classFactory.openClassFile(e);
    }
    choose(e, n) {
      this.classFactory.choose(e, n);
    }
    retain(e) {
      return this.classFactory.retain(e);
    }
    cast(e, n) {
      return this.classFactory.cast(e, n);
    }
    array(e, n) {
      return this.classFactory.array(e, n);
    }
    backtrace(e) {
      return Yn(this.vm, e);
    }
    isMainThread() {
      let e = this.classFactory.use("android.os.Looper"), n = e.getMainLooper(), r = e.myLooper();
      return r === null ? false : n.$isSameObject(r);
    }
    registerClass(e) {
      return this.classFactory.registerClass(e);
    }
    deoptimizeEverything() {
      let { vm: e } = this;
      return nr(e, e.getEnv());
    }
    deoptimizeBootImage() {
      let { vm: e } = this;
      return rr(e, e.getEnv());
    }
    deoptimizeMethod(e) {
      let { vm: n } = this;
      return tr(n, n.getEnv(), e);
    }
    isMethodDeoptimized(e) {
      let { vm: n } = this;
      return or(n, n.getEnv(), e);
    }
    _checkAvailable() {
      if (!this.available) throw new Error("Java API not available");
    }
    _isAppProcess() {
      let e = this._cachedIsAppProcess;
      if (e === null) {
        if (this.api.flavor === "jvm") return e = false, this._cachedIsAppProcess = e, e;
        let n = new NativeFunction(Module.getGlobalExportByName("readlink"), "pointer", ["pointer", "pointer", "pointer"], { exceptions: "propagate" }), r = Memory.allocUtf8String("/proc/self/exe"), o = 1024, i = Memory.alloc(o), s = n(r, i, ptr(o)).toInt32();
        if (s !== -1) {
          let l = i.readUtf8String(s);
          e = /^\/system\/bin\/app_process/.test(l);
        } else e = true;
        this._cachedIsAppProcess = e;
      }
      return e;
    }
  };
  function Tr(t8, e) {
    let n = t8.use("android.os.Process");
    t8.loader = e.getClassLoader(), n.myUid() === n.SYSTEM_UID.value ? (t8.cacheDir = "/data/system", t8.codeCacheDir = "/data/dalvik-cache") : "getCodeCacheDir" in e ? (t8.cacheDir = e.getCacheDir().getCanonicalPath(), t8.codeCacheDir = e.getCodeCacheDir().getCanonicalPath()) : (t8.cacheDir = e.getFilesDir().getCanonicalPath(), t8.codeCacheDir = e.getCacheDir().getCanonicalPath());
  }
  function gi(t8, e) {
    let n = t8.use("java.io.File");
    t8.loader = e.getClassLoader();
    let r = n.$new(e.getDataDir()).getCanonicalPath();
    t8.cacheDir = r, t8.codeCacheDir = r + "/cache";
  }
  var xr = new Lr();
  Script.bindWeak(xr, () => {
    xr._dispose();
  });
  var Kp = xr;

  // src/global.js
  var Java = Kp;
  REMOTE_SCRIPT_GLOBAL;
  try {
    BUNDLE_SCRIPT_PACKAGE;
  } catch (e) {
    console.log(e);
  }
  try {
    USER_SCRIPT_GLOBAL;
  } catch (e) {
    console.log(e);
  }
  try {
    USER_SCRIPT_PACKAGE;
  } catch (e) {
    console.log(e);
  }
  if (globalThis["DONT_SEND_READY"] === void 0) {
    send("ready");
  }
  function getMethodOverloadFromMethodData(methodData) {
    const declaredClassName = methodData.getDeclaredClass().getName();
    const targetClass = Java.use(declaredClassName);
    const reflectMethod = methodData.getMethodInstance(Java.classFactory.loader);
    const methodName = reflectMethod.getName();
    const parameterClasses = reflectMethod.getParameterTypes();
    const parameterTypes = [];
    for (const parameterClass of parameterClasses) {
      parameterTypes.push(parameterClass.getName());
    }
    return targetClass[methodName].overload(...parameterTypes);
  }
  function findFactoryByClassName(className) {
    const loaders = Java.enumerateClassLoadersSync();
    for (const loader of loaders) {
      try {
        const factory = Java.ClassFactory.get(loader);
        factory.use(className);
        return factory;
      } catch (e) {
      }
    }
    let found = null;
    Java.choose("java.lang.ClassLoader", {
      onMatch: function(loader) {
        if (found !== null) {
          return "stop";
        }
        try {
          const factory = Java.ClassFactory.get(loader);
          factory.use(className);
          found = factory;
          return "stop";
        } catch (e) {
          return "continue";
        }
      },
      onComplete: function() {
      }
    });
    return found;
  }
  function findClass(name) {
    for (const loader of Java.enumerateClassLoadersSync()) {
      try {
        return Java.ClassFactory.get(loader).use(name);
      } catch (e) {
      }
    }
    let found = null;
    Java.choose("java.lang.ClassLoader", {
      onMatch: function(loader) {
        if (found !== null) {
          return "stop";
        }
        try {
          found = Java.ClassFactory.get(loader).use(name);
          return "stop";
        } catch (e) {
          return "continue";
        }
      },
      onComplete: function() {
      }
    });
    return found;
  }
  function toast(text) {
    var Toast = Java.use("android.widget.Toast");
    Java.scheduleOnMainThread(function() {
      Toast.makeText(getContext(), Java.use("java.lang.String").$new(text), Toast.LENGTH_SHORT.value).show();
    });
  }
  function getContext() {
    var ActivityThread = Java.use("android.app.ActivityThread");
    var currentApplication = ActivityThread.currentApplication();
    var context = currentApplication.getApplicationContext();
    return context;
  }
  function findClassByStrings(bridge, strings, notStrings = []) {
    const FKIAB = findFactoryByClassName("com.fuck.iab.NativeBridge");
    const FindClass = FKIAB.use(
      "org.luckypray.dexkit.query.FindClass"
    );
    const ClassMatcher = FKIAB.use(
      "org.luckypray.dexkit.query.matchers.ClassMatcher"
    );
    const ClassData = FKIAB.use(
      "org.luckypray.dexkit.result.ClassData"
    );
    const matcher = ClassMatcher.create();
    if (strings.length > 0) {
      matcher.usingStrings(
        Java.array("java.lang.String", strings)
      );
    }
    for (const s of notStrings) {
      const excludedMatcher = ClassMatcher.create().usingStrings(
        Java.array("java.lang.String", [s])
      );
      matcher.addNoneOf(excludedMatcher);
    }
    const query = FindClass.create().matcher(matcher);
    const results = bridge.findClass(query);
    if (results.size() !== 1) {
      throw new Error(`Found ${results.size()} classes`);
    }
    return Java.cast(results.get(0), ClassData);
  }
  function findMethodInClassByReturnType(classData, returnType) {
    const FKIAB = findFactoryByClassName("com.fuck.iab.NativeBridge");
    const FindMethod = FKIAB.use(
      "org.luckypray.dexkit.query.FindMethod"
    );
    const MethodMatcher = FKIAB.use(
      "org.luckypray.dexkit.query.matchers.MethodMatcher"
    );
    const MethodData = FKIAB.use(
      "org.luckypray.dexkit.result.MethodData"
    );
    const matcher = MethodMatcher.create().returnType(returnType);
    const query = FindMethod.create().matcher(matcher);
    const results = classData.findMethod(query);
    if (results.size() !== 1) {
      throw new Error(
        `Found ${results.size()} methods with return type "${returnType}"`
      );
    }
    return Java.cast(results.get(0), MethodData);
  }
  function findMethodInClassByStringsAndNumbers(classData, strings, numbers) {
    const FKIAB = findFactoryByClassName("com.fuck.iab.NativeBridge");
    const FindMethod = FKIAB.use(
      "org.luckypray.dexkit.query.FindMethod"
    );
    const MethodMatcher = FKIAB.use(
      "org.luckypray.dexkit.query.matchers.MethodMatcher"
    );
    const MethodData = FKIAB.use(
      "org.luckypray.dexkit.result.MethodData"
    );
    const matcher = MethodMatcher.create();
    if (strings.length > 0) {
      matcher.usingStrings(
        Java.array("java.lang.String", strings)
      );
    }
    if (numbers.length > 0) {
      const ArrayList = Java.use("java.util.ArrayList");
      const Integer = Java.use("java.lang.Integer");
      const Double = Java.use("java.lang.Double");
      const numberList = ArrayList.$new();
      numbers.forEach((n) => {
        const boxed = Number.isInteger(n) ? Integer.valueOf(n) : Double.valueOf(n);
        numberList.add(boxed);
      });
      matcher.usingNumbers.overload("java.util.Collection").call(matcher, numberList);
    }
    const query = FindMethod.create().matcher(matcher);
    const results = classData.findMethod(query);
    if (results.size() !== 1) {
      throw new Error(
        `Found ${results.size()} methods for strings=${JSON.stringify(strings)}, numbers=${JSON.stringify(numbers)}`
      );
    }
    return Java.cast(results.get(0), MethodData);
  }
  function findMethodInClassByParamTypes(classData, paramTypes) {
    const FKIAB = findFactoryByClassName("com.fuck.iab.NativeBridge");
    const FindMethod = FKIAB.use(
      "org.luckypray.dexkit.query.FindMethod"
    );
    const MethodMatcher = FKIAB.use(
      "org.luckypray.dexkit.query.matchers.MethodMatcher"
    );
    const MethodData = FKIAB.use(
      "org.luckypray.dexkit.result.MethodData"
    );
    const matcher = MethodMatcher.create().paramTypes(
      Java.array("java.lang.String", paramTypes)
    );
    const query = FindMethod.create().matcher(matcher);
    const results = classData.findMethod(query);
    if (results.size() !== 1) {
      throw new Error(
        `Found ${results.size()} methods with parameters: (${paramTypes.join(", ")})`
      );
    }
    return Java.cast(results.get(0), MethodData);
  }
  function printMethods(clazz) {
    const methods = clazz.class.getDeclaredMethods();
    console.log(`
=== Methods of ${clazz.$className} ===`);
    for (let i = 0; i < methods.length; i++) {
      console.log(methods[i].toString());
    }
    console.log(`=== Total: ${methods.length} methods ===
`);
  }
  function findMethodInClassByInvokedMethodNames(classData, methodNames) {
    const FKIAB = findFactoryByClassName("com.fuck.iab.NativeBridge");
    const FindMethod = FKIAB.use(
      "org.luckypray.dexkit.query.FindMethod"
    );
    const MethodMatcher = FKIAB.use(
      "org.luckypray.dexkit.query.matchers.MethodMatcher"
    );
    const MethodsMatcher = FKIAB.use(
      "org.luckypray.dexkit.query.matchers.MethodsMatcher"
    );
    const MethodData = FKIAB.use(
      "org.luckypray.dexkit.result.MethodData"
    );
    const invokedMethods = MethodsMatcher.create();
    methodNames.forEach((name) => {
      invokedMethods.add(
        MethodMatcher.create().name(name)
      );
    });
    const matcher = MethodMatcher.create().invokeMethods(invokedMethods);
    const query = FindMethod.create().matcher(matcher);
    const results = classData.findMethod(query);
    if (results.size() !== 1) {
      throw new Error(
        `Found ${results.size()} methods invoking: ${methodNames.join(", ")}`
      );
    }
    return Java.cast(results.get(0), MethodData);
  }
})();
