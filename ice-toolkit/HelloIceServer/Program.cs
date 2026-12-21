/* ==========================================================================
   算法模拟服务端 —— 真实 AlgorithmService.ice 契约
   Identity: QNServerAlg
   Endpoint: tcp -h 0.0.0.0 -p 10010
   
   实现 IQNSAlgHandle 接口的 5 个方法，全部返回 EECSuccess(0)
   ========================================================================== */

using Ice;
using QNServer; // slice2cs 从 AlgorithmService.ice 生成

// ---- IQNSAlgHandle 实现 ----
// IQNSAlgHandleDisp_ 是 slice2cs 生成的抽象基类
public class MockAlgHandle : IQNSAlgHandleDisp_
{
    public override EErrorCode AlgImageHandle(SDevice sd, byte[] seqImg, SAlgConfig sac, Ice.Current current = null)
    {
        Console.WriteLine($"[AlgImageHandle] device={sd?.strID}, imgBytes={seqImg?.Length ?? 0}");
        return EErrorCode.EECSuccess;
    }

    public override EErrorCode StartAllDeviceALG(SDevice[] sds, Ice.Current current = null)
    {
        Console.WriteLine($"[StartAllDeviceALG] devices={sds?.Length ?? 0}");
        if (sds != null) foreach (var d in sds) Console.WriteLine($"  - {d.strID}");
        return EErrorCode.EECSuccess;
    }

    public override EErrorCode StopALLDeviceALG(Ice.Current current = null)
    {
        Console.WriteLine("[StopALLDeviceALG]");
        return EErrorCode.EECSuccess;
    }

    public override EErrorCode StartSpecialDeviceALG(SDevice sd, Ice.Current current = null)
    {
        Console.WriteLine($"[StartSpecialDeviceALG] device={sd?.strID}");
        return EErrorCode.EECSuccess;
    }

    public override EErrorCode StopSpecialDeviceALG(string strDeviceID, Ice.Current current = null)
    {
        Console.WriteLine($"[StopSpecialDeviceALG] device={strDeviceID}");
        return EErrorCode.EECSuccess;
    }
}

// ---- 程序入口 ----
class Program
{
    static void Main(string[] args)
    {
        Console.WriteLine("=== ICE 算法模拟服务端 (真实契约) ===");
        Console.WriteLine();

        // Ctrl+C 优雅退出
        Console.CancelKeyPress += (sender, eventArgs) =>
        {
            eventArgs.Cancel = true;
            Console.WriteLine("\n正在关闭...");
            Environment.Exit(0);
        };

        using var communicator = Ice.Util.initialize(ref args);

        // tcp 给 Node.js 等原生 TCP 客户端；ws 给浏览器 ice.js 客户端
        // 不同传输不能绑同一端口，ws 用 10011
        var adapter = communicator.createObjectAdapterWithEndpoints(
            "AlgAdapter",
            "tcp -h 0.0.0.0 -p 10010:ws -h 0.0.0.0 -p 10011");

        // ⭐ Identity = QNServerAlg（前端 VUE_APP_ICE_IDENTITY 必须完全一致）
        adapter.add(
            new MockAlgHandle(),
            Ice.Util.stringToIdentity("QNServerAlg"));

        adapter.activate();

        Console.WriteLine("✅ ICE 服务启动成功!");
        Console.WriteLine($"   TCP  监听: tcp://0.0.0.0:10010  (Node.js 原生 TCP)");
        Console.WriteLine($"   WS   监听: ws://0.0.0.0:10011  (浏览器 ice.js WebSocket)");
        Console.WriteLine($"   Identity: QNServerAlg");
        Console.WriteLine($"   接口: IQNSAlgHandle (5 方法全实现)");
        Console.WriteLine();
        Console.WriteLine("按 Ctrl+C 退出\n");

        communicator.waitForShutdown();
    }
}
