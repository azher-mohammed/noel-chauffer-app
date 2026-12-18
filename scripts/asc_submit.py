import os,sys,time,json,base64,urllib.request,urllib.error
# JWT ES256 using cryptography if available else install in workflow
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import ec, utils
def b64u(b): return base64.urlsafe_b64encode(b).rstrip(b'=').decode()
key=serialization.load_pem_private_key(base64.b64decode(os.environ['ASC_KEY_B64']),None)
now=int(time.time())
head=b64u(json.dumps({"alg":"ES256","kid":os.environ['ASC_KID'],"typ":"JWT"}).encode())
pay=b64u(json.dumps({"iss":os.environ['ASC_ISS'],"iat":now,"exp":now+1200,"aud":"appstoreconnect-v1"}).encode())
sig=key.sign(f"{head}.{pay}".encode(),ec.ECDSA(hashes.SHA256()))
r,s=utils.decode_dss_signature(sig); raw=r.to_bytes(32,'big')+s.to_bytes(32,'big')
TOKEN=f"{head}.{pay}.{b64u(raw)}"
def req(method,path,body=None):
    r=urllib.request.Request("https://api.appstoreconnect.apple.com"+path,method=method,
      data=json.dumps(body).encode() if body else None,
      headers={"Authorization":f"Bearer {TOKEN}","Content-Type":"application/json"})
    try:
        with urllib.request.urlopen(r) as resp: return resp.status,json.loads(resp.read() or b'{}')
    except urllib.error.HTTPError as e:
        return e.code,json.loads(e.read() or b'{}')
APPS={"driver":"6842293327","customer":"6842351431"}
def status():
    for name,aid in APPS.items():
        st,d=req("GET",f"/v1/apps/{aid}/appStoreVersions?limit=10")
        print(name,"versions",st)
        for v in d.get("data",[]):
            a=v["attributes"]; print(" ",v["id"],a.get("versionString"),a.get("appStoreState"),a.get("releaseType"))
            st2,d2=req("GET",f"/v1/appStoreVersions/{v['id']}/build")
            b=d2.get("data"); print("   build",b["attributes"].get("version") if b else None, b["id"] if b else "")
        st,d=req("GET",f"/v1/builds?filter[app]={aid}&sort=-uploadedDate&limit=5")
        print(name,"builds",st,[(x["attributes"].get("version"),x["attributes"].get("processingState"),x["attributes"].get("expired")) for x in d.get("data",[])])
        st,d=req("GET",f"/v1/apps/{aid}/reviewSubmissions?limit=5")
        print(name,"reviewSubs",st,[(x["id"],x["attributes"].get("state"),x["attributes"].get("platform")) for x in d.get("data",[])])
mode=sys.argv[1]
if mode=="status": status()
