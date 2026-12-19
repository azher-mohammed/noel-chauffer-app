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

def get_build(aid,num):
    st,d=req("GET",f"/v1/builds?filter[app]={aid}&sort=-uploadedDate&limit=20")
    for x in d.get("data",[]):
        if x["attributes"].get("version")==num: return x
    return None
def get_version(aid,vs):
    st,d=req("GET",f"/v1/apps/{aid}/appStoreVersions?filter[versionString]={vs}&limit=1")
    return d["data"][0] if d.get("data") else None
def submit_version(aid,vid):
    # create review submission, add item, submit
    st0,d0=req("GET",f"/v1/apps/{aid}/reviewSubmissions?filter[state]=READY_FOR_REVIEW&limit=1")
    if d0.get("data"):
        sid=d0["data"][0]["id"]; print("reuseSub",sid)
        st,d=req("POST","/v1/reviewSubmissionItems",{"data":{"type":"reviewSubmissionItems","relationships":{"reviewSubmission":{"data":{"type":"reviewSubmissions","id":sid}},"appStoreVersion":{"data":{"type":"appStoreVersions","id":vid}}}}})
        print("addItem",st,json.dumps(d)[:3000])
        if st<300:
            st,d=req("PATCH",f"/v1/reviewSubmissions/{sid}",{"data":{"type":"reviewSubmissions","id":sid,"attributes":{"submitted":True}}})
            print("submit",st,json.dumps(d)[:1000])
        return
    st,d=req("POST","/v1/reviewSubmissions",{"data":{"type":"reviewSubmissions","attributes":{"platform":"IOS"},"relationships":{"app":{"data":{"type":"apps","id":aid}}}}})
    print("createSub",st,json.dumps(d)[:500])
    if st>=300: return
    sid=d["data"]["id"]
    st,d=req("POST","/v1/reviewSubmissionItems",{"data":{"type":"reviewSubmissionItems","relationships":{"reviewSubmission":{"data":{"type":"reviewSubmissions","id":sid}},"appStoreVersion":{"data":{"type":"appStoreVersions","id":vid}}}}})
    print("addItem",st,json.dumps(d)[:3000])
    st,d=req("PATCH",f"/v1/reviewSubmissions/{sid}",{"data":{"type":"reviewSubmissions","id":sid,"attributes":{"submitted":True}}})
    print("submit",st,json.dumps(d)[:800])
if mode=="customer":
    aid=APPS["customer"]; v=get_version(aid,"1.0"); print("ver",v["id"],v["attributes"])
    b=get_build(aid,"27"); print("build27",b["id"],b["attributes"]["processingState"])
    # cancel waiting submission
    st,d=req("GET",f"/v1/apps/{aid}/reviewSubmissions?filter[state]=WAITING_FOR_REVIEW&limit=5")
    for s in d.get("data",[]):
        st2,d2=req("PATCH",f"/v1/reviewSubmissions/{s['id']}",{"data":{"type":"reviewSubmissions","id":s["id"],"attributes":{"canceled":True}}})
        print("cancel",s["id"],st2,json.dumps(d2)[:400])
    import time as t; t.sleep(5)
    st,d=req("PATCH",f"/v1/appStoreVersions/{v['id']}/relationships/build",{"data":{"type":"builds","id":b["id"]}})
    print("attach27",st,json.dumps(d)[:400])
    st,d=req("PATCH",f"/v1/appStoreVersions/{v['id']}",{"data":{"type":"appStoreVersions","id":v["id"],"attributes":{"releaseType":"AFTER_APPROVAL"}}})
    print("releaseType",st)
    submit_version(aid,v["id"]); status()
if mode=="driver_create":
    aid=APPS["driver"]; v=get_version(aid,"1.0.2")
    if not v:
        st,d=req("POST","/v1/appStoreVersions",{"data":{"type":"appStoreVersions","attributes":{"platform":"IOS","versionString":"1.0.2","releaseType":"AFTER_APPROVAL"},"relationships":{"app":{"data":{"type":"apps","id":aid}}}}})
        print("createVer",st,json.dumps(d)[:600]); v=d.get("data")
    if v:
        print("ver102",v["id"],v["attributes"])
        st,d=req("GET",f"/v1/appStoreVersions/{v['id']}/appStoreVersionLocalizations")
        print("locs",st,[(x["id"],x["attributes"].get("locale")) for x in d.get("data",[])])
        for x in d.get("data",[]):
            st2,d2=req("PATCH",f"/v1/appStoreVersionLocalizations/{x['id']}",{"data":{"type":"appStoreVersionLocalizations","id":x["id"],"attributes":{"whatsNew":"Bug fixes and improvements. The app now opens directly to Home."}}})
            print("whatsNew",x["attributes"].get("locale"),st2)
if mode=="driver_submit":
    aid=APPS["driver"]; v=get_version(aid,"1.0.2"); b=get_build(aid,"39")
    print("ver",v and v["id"],v and v["attributes"]); print("build39",b and b["id"],b and b["attributes"]["processingState"])
    if v and b and b["attributes"]["processingState"]=="VALID":
        st,d=req("PATCH",f"/v1/appStoreVersions/{v['id']}/relationships/build",{"data":{"type":"builds","id":b["id"]}})
        print("attach39",st,json.dumps(d)[:400])
        submit_version(aid,v["id"])
    status()
