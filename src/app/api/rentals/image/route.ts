import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
export async function GET(request: Request) {
  if (!(await auth())?.user?.id) return new Response(null,{status:401});
  const p=new URL(request.url).searchParams;
  const index=Number(p.get("index"));
  if (!p.get("id") || !Number.isInteger(index) || index<0 || index>2) return new Response(null,{status:400});
  const item=await prisma.equipment.findUnique({where:{id:p.get("id")!},select:{images:true}});
  const data=item?.images[index];
  if (!data?.startsWith("data:image/jpeg;base64,")) return new Response(null,{status:404});
  return new Response(Buffer.from(data.split(",")[1],"base64"),{headers:{"Content-Type":"image/jpeg","Cache-Control":"private, max-age=300","X-Content-Type-Options":"nosniff"}});
}