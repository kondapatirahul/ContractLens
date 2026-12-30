(function (root, factory) {
  const c = typeof module !== "undefined" && module.exports ? require("../core") : root.ContractCore;
  const tools = factory(c);
  if (typeof module !== "undefined" && module.exports) module.exports = tools;
  else root.ContractWorkbench.register(tools);
})(globalThis, function (c) {
  "use strict";
  return [
    {
      id: "offset-audit",
      title: "Offset page audit",
      description: "Detect gaps, overlaps and inconsistent totals between supplied pages.",
      group: "Pagination",
      example: {
        "pages": [
          {
            "offset": 0,
            "ids": [
              "a",
              "b"
            ],
            "total": 3
          },
          {
            "offset": 2,
            "ids": [
              "c"
            ],
            "total": 3
          }
        ]
      },
      run(input) {
        c.fields(input,["pages"]);
        const pages=c.list(input.pages,"Pages").map(page=>{
          c.object(page);
          const ids=c.list(page.ids,"IDs");
          ids.forEach(id=>c.text(id,"ID"));
          return {offset:c.integer(page.offset,"Offset"),ids,total:c.integer(page.total,"Total")};
        }).sort((a,b)=>a.offset-b.offset);
        const issues=[];
        const seen=new Set();
        let end=0;
        for(const page of pages){
          if(page.offset!==end) issues.push({kind:page.offset>end?"gap":"overlap",offset:page.offset});
          if(page.total!==pages[0].total) issues.push({kind:"inconsistent total",offset:page.offset});
          if(page.offset+page.ids.length>page.total) issues.push({kind:"beyond total",offset:page.offset});
          for(const id of page.ids){
            if(seen.has(id)) issues.push({kind:"duplicate ID",id});
            seen.add(id);
          }
          end=Math.max(end,page.offset+page.ids.length);
        }
        return {issues,unique:seen.size,end,complete:pages.length>0&&issues.length===0&&end===pages[0].total};
      }
    },
    {
      id: "cursor-audit",
      title: "Cursor chain audit",
      description: "Check continuity, duplicate cursors and terminal pages in supplied order.",
      group: "Pagination",
      example: {
        "pages": [
          {
            "cursor": null,
            "next": "p2"
          },
          {
            "cursor": "p2",
            "next": null
          }
        ]
      },
      run(input) {
        c.fields(input,["pages"]);
        const pages=c.list(input.pages,"Pages");
        const issues=[];
        const visited=new Set();
        let expected=null;
        for(const [index,page] of pages.entries()){
          c.object(page);
          for(const key of ["cursor","next"]){
            if(!c.own(page,key)) c.fail("Cursor and next are required.");
            if(page[key]!==null) c.text(page[key],key);
          }
          if(page.cursor!==expected) issues.push({index,kind:"discontinuity"});
          if(index>0&&expected===null) issues.push({index,kind:"page after terminal"});
          if(visited.has(page.cursor)) issues.push({index,kind:"repeated cursor"});
          visited.add(page.cursor);
          if(page.next!==null&&visited.has(page.next)) issues.push({index,kind:"cycle"});
          expected=page.next;
        }
        return {issues,complete:pages.length>0&&expected===null&&issues.length===0,next:expected};
      }
    },
    {
      id: "page-order",
      title: "Cross-page order check",
      description: "Check numeric or string ordering across page boundaries.",
      group: "Pagination",
      example: {
        "direction": "asc",
        "pages": [
          [
            1,
            2
          ],
          [
            2,
            5
          ]
        ]
      },
      run(input) {
        c.fields(input,["direction","pages"]);
        const direction=c.choice(input.direction,["asc","desc"],"Direction");
        let prior;
        let valueType;
        let previousPosition;
        const inversions=[];
        let values=0;
        for(const [pageIndex,page] of c.list(input.pages,"Pages").entries()){
          for(const [index,value] of c.list(page,"Page").entries()){
            const type=c.kind(value);
            if(!["number","string"].includes(type)) c.fail("Sort value must be a number or string.");
            if(valueType!==undefined&&valueType!==type) c.fail("Mixed sort value types.");
            valueType=type;
            const position={page:pageIndex,index};
            if(values&&(direction==="asc"?value<prior:value>prior)) inversions.push({previous:previousPosition,current:position});
            prior=value;
            previousPosition=position;
            values++;
          }
        }
        return {sorted:inversions.length===0,inversions,values};
      }
    },
    {
      id: "page-total-review",
      title: "Page total consistency",
      description: "Compare declared totals against observed distinct records and optional snapshot identifiers.",
      group: "Pagination",
      example: {
        "pages": [
          {
            "total": 3,
            "ids": [
              "a",
              "b"
            ],
            "snapshot": "v1"
          },
          {
            "total": 3,
            "ids": [
              "c"
            ],
            "snapshot": "v1"
          }
        ]
      },
      run(input) {
        c.fields(input,["pages"]);
        const totals=new Set(),snapshots=new Set(),ids=new Set(),duplicates=new Set();
        const rows=[];
        for(const [index,page] of c.list(input.pages,"Pages").entries()){
          c.object(page);
          const total=c.integer(page.total,"Total");
          totals.add(total);
          if(page.snapshot!==undefined) snapshots.add(c.text(page.snapshot,"Snapshot"));
          const entries=c.list(page.ids,"IDs");
          for(const id of entries){
            c.text(id,"ID");
            if(ids.has(id)) duplicates.add(id);
            ids.add(id);
          }
          rows.push({index,total,records:entries.length,snapshot:page.snapshot===undefined?null:page.snapshot});
        }
        const declared=totals.size===1?[...totals][0]:null;
        return {rows,declared,distinct:ids.size,duplicates:[...duplicates],consistentTotals:totals.size===1,consistentSnapshots:snapshots.size<=1,exact:declared!==null&&declared===ids.size&&duplicates.size===0&&snapshots.size<=1};
      }
    },
  ];
});
