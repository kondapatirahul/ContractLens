(function (root, factory) {
  const c = typeof module !== "undefined" && module.exports ? require("../core") : root.ContractCore;
  const tools = factory(c);
  if (typeof module !== "undefined" && module.exports) module.exports = tools;
  else root.ContractWorkbench.register(tools);
})(globalThis, function (c) {
  "use strict";
  return [
    {
      id: "security-header-review",
      title: "Response security header review",
      description: "Review presence of selected browser security headers; absence is advisory, not proof of vulnerability.",
      group: "Response policies",
      example: {
        "headers": {
          "content-type": "application/json",
          "x-content-type-options": "nosniff"
        }
      },
      run(input) {
        const headers=c.object(input.headers,"Headers");
        const normalized=Object.fromEntries(Object.entries(headers).map(([k,v])=>[k.toLowerCase(),c.text(v,"Header value",5000,true)]));
        const rules=[
         ["x-content-type-options",value=>value.toLowerCase()==="nosniff","Expected nosniff"],
         ["content-security-policy",value=>!!value.trim(),"Review policy directives and applicability"],
         ["strict-transport-security",value=>/max-age\s*=\s*[1-9]\d*/i.test(value),"Review HTTPS-only HSTS policy"],
         ["referrer-policy",value=>!!value.trim(),"Review referrer policy"],
         ["permissions-policy",value=>!!value.trim(),"Review permission controls"]
        ];
        const checks=rules.map(([name,predicate,note])=>({name,status:!c.own(normalized,name)?"Missing":predicate(normalized[name])?"Present":"Review",note}));
        return {checks,missing:checks.filter(row=>row.status==="Missing").length,review:checks.filter(row=>row.status==="Review").length};
      }
    },
    {
      id: "cache-policy",
      title: "Cache-Control directive review",
      description: "Parse cache directives and flag contradictory or potentially inappropriate caching for private data.",
      group: "Response policies",
      example: {
        "cacheControl": "public, max-age=600",
        "privateResponse": true
      },
      run(input) {
        const raw=c.text(input.cacheControl??"","Cache-Control",4000,true);
        const directives=new Map(),findings=[];
        for(const segment of raw.split(",")){
         const trimmed=segment.trim();
         if(!trimmed)continue;
         const [name,...rest]=trimmed.split("=");
         const key=name.trim().toLowerCase(),value=rest.join("=").trim().replace(/^"|"$/g,"");
         if(directives.has(key))findings.push("Duplicate directive: "+key);
         directives.set(key,value);
         if(["max-age","s-maxage"].includes(key)&&!/^\d+$/.test(value))findings.push("Invalid duration: "+key);
        }
        if(directives.has("public")&&directives.has("private"))findings.push("Conflicting public and private directives");
        if(input.privateResponse===true&&directives.has("public"))findings.push("Private response permits public caching");
        if(input.privateResponse===true&&!directives.has("no-store"))findings.push("Review whether private data requires no-store");
        return {directives:[...directives].map(([name,value])=>({name,value})),findings};
      }
    },
    {
      id: "response-metadata",
      title: "Response metadata consistency",
      description: "Check expected no-content statuses, byte length, JSON parseability and media type.",
      group: "Response policies",
      example: {
        "status": 200,
        "contentType": "application/json",
        "body": "{\"ok\":true}",
        "contentLength": 11
      },
      run(input) {
        const status=c.integer(input.status,"HTTP status",100,599);
        const body=c.text(input.body??"","Body",500000,true);
        const mime=c.text(input.contentType??"","Content type",200,true).split(";")[0].trim().toLowerCase();
        const bytes=new TextEncoder().encode(body).length;
        const issues=[];
        if([204,304].includes(status)&&bytes>0)issues.push("Status normally has no response body");
        if(c.own(input,"contentLength")&&c.integer(input.contentLength,"Content length",0,10000000)!==bytes)issues.push("Body size differs from declared Content-Length");
        let jsonValid=null;
        if(mime==="application/json"||mime.endsWith("+json")){
         try{JSON.parse(body);jsonValid=true;}catch{jsonValid=false;issues.push("Body is not valid JSON");}
        }
        return {status,bytes,mediaType:mime,jsonValid,issues};
      }
    },
  ];
});
