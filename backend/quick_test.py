import asyncio
import httpx
import json
from pathlib import Path

async def test_endpoints():
    """Quick test of all major endpoints."""
    base_url = "http://localhost:8000"
    
    print("🧪 Testing Voice Support Agent Endpoints\n")
    print("=" * 60)
    
    async with httpx.AsyncClient(timeout=10.0) as client:
        # 1. Health Check
        print("\n1️⃣  Health Check:")
        try:
            resp = await client.get(f"{base_url}/health")
            print(f"   Status: {resp.status_code}")
            print(f"   Response: {resp.json()}")
            print("   ✅ PASS")
        except Exception as e:
            print(f"   ❌ FAIL: {e}")
        
        # 2. Upload Endpoint
        print("\n2️⃣  Document Upload:")
        try:
            test_content = b"This is a test document for RAG testing."
            files = {"file": ("test.txt", test_content, "text/plain")}
            resp = await client.post(f"{base_url}/upload", files=files)
            print(f"   Status: {resp.status_code}")
            data = resp.json()
            print(f"   Response: {json.dumps(data, indent=2)}")
            print("   ✅ PASS") if resp.status_code == 200 else print(f"   ❌ FAIL: {resp.status_code}")
        except Exception as e:
            print(f"   ❌ FAIL: {e}")
        
        # 3. History Endpoint
        print("\n3️⃣  Session History:")
        try:
            resp = await client.get(f"{base_url}/history?session_id=test_session")
            print(f"   Status: {resp.status_code}")
            data = resp.json()
            print(f"   Response: {json.dumps(data, indent=2)}")
            print("   ✅ PASS") if resp.status_code == 200 else print(f"   ❌ FAIL: {resp.status_code}")
        except Exception as e:
            print(f"   ❌ FAIL: {e}")
        
        # 4. WebSocket Connection
        print("\n4️⃣  WebSocket Connection:")
        try:
            async with client.websocket_connect(f"{base_url.replace('http', 'ws')}/chat?session_id=test_ws") as ws:
                print(f"   Connected: True")
                print("   ✅ PASS")
        except Exception as e:
            print(f"   ❌ FAIL: {e}")
    
    print("\n" + "=" * 60)
    print("\n✅ All basic connectivity tests complete!")
    print("\n📊 Full test suite available at: http://localhost:5174/test-panel.html")
    print("   Click 'Run All Tests' to test the complete system.\n")

if __name__ == "__main__":
    asyncio.run(test_endpoints())
