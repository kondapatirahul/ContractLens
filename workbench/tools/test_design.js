(function (root, factory) {
  const c = typeof module !== "undefined" && module.exports ? require("../core") : root.ContractCore;
  const tools = factory(c);
  if (typeof module !== "undefined" && module.exports) module.exports = tools;
  else root.ContractWorkbench.register(tools);
})(globalThis, function (c) {
  "use strict";
  return [
    {
      id: "numeric-boundaries",
      title: "Numeric boundary cases",
      description: "Generate below, at and above integer limits, classifying each input against the chosen closed range.",
      group: "Test design",
      example: {
        "minimum": 1,
        "maximum": 5
      },
      run(input) {
        const minimum=c.integer(input.minimum,"Minimum",-1000000,1000000),maximum=c.integer(input.maximum,"Maximum",-1000000,1000000);
        if(minimum>maximum)c.fail("Minimum exceeds maximum.");
        const values=[...new Set([minimum-1,minimum,minimum+1,Math.floor((minimum+maximum)/2),maximum-1,maximum,maximum+1])].sort((a,b)=>a-b);
        return {minimum,maximum,cases:values.map(value=>({value,expected:value>=minimum&&value<=maximum?"Accept":"Reject"}))};
      }
    },
    {
      id: "string-boundaries",
      title: "String boundary cases",
      description: "Generate deterministic synthetic strings around Unicode code-point length constraints.",
      group: "Test design",
      example: {
        "minLength": 2,
        "maxLength": 8,
        "character": "\u00e9"
      },
      run(input) {
        const min=c.integer(input.minLength,"Minimum length",0,500),max=c.integer(input.maxLength,"Maximum length",0,500);
        if(min>max)c.fail("Minimum exceeds maximum.");
        const symbol=c.text(input.character??"x","Character",8);
        if(Array.from(symbol).length!==1)c.fail("Choose exactly one Unicode code point.");
        const lengths=[...new Set([0,Math.max(0,min-1),min,Math.min(max,min+1),max,max+1])].sort((a,b)=>a-b);
        return {cases:lengths.map(length=>({length,value:symbol.repeat(length),expected:length>=min&&length<=max?"Accept":"Reject"}))};
      }
    },
    {
      id: "pairwise-cases",
      title: "Pairwise combination planner",
      description: "Build deterministic pairwise coverage for small input factor domains using greedy selection from bounded Cartesian candidates.",
      group: "Test design",
      example: {
        "factors": [
          {
            "name": "role",
            "values": [
              "guest",
              "member"
            ]
          },
          {
            "name": "mode",
            "values": [
              "read",
              "write"
            ]
          },
          {
            "name": "region",
            "values": [
              "A",
              "B"
            ]
          }
        ]
      },
      run(input) {
        const factors=c.list(input.factors,"Factors",8);
        if(factors.length<2)c.fail("At least two factors are required.");
        const names=factors.map(f=>c.text(f.name,"Factor name",40));
        c.unique(names,"Factor names");
        let candidates=[[]],product=1;
        for(const factor of factors){
         const values=c.list(factor.values,"Factor values",8);
         if(!values.length)c.fail("Every factor needs a value.");
         c.unique(values.map(c.canonical),"Factor values");
         product*=values.length;
         if(product>4096)c.fail("Cartesian candidate limit exceeded.");
         candidates=candidates.flatMap(row=>values.map(value=>[...row,value]));
        }
        function pairs(row){
         const result=[];
         for(let i=0;i<row.length;i++)for(let j=i+1;j<row.length;j++)result.push(c.canonical([i,row[i],j,row[j]]));
         return result;
        }
        const mapped=candidates.map(row=>({row,pairs:pairs(row)}));
        const outstanding=new Set(mapped.flatMap(item=>item.pairs));
        const required=outstanding.size,selected=[];
        while(outstanding.size){
         let best=null,bestScore=0;
         for(const row of mapped){
          const score=row.pairs.filter(pair=>outstanding.has(pair)).length;
          if(score>bestScore){best=row;bestScore=score;}
         }
         if(!best)c.fail("Unable to cover all combinations.");
         selected.push(Object.fromEntries(names.map((name,index)=>[name,best.row[index]])));
         for(const pair of best.pairs)outstanding.delete(pair);
        }
        return {candidateCount:product,requiredPairs:required,caseCount:selected.length,cases:selected};
      }
    },
  ];
});
