import markdown
from weasyprint import HTML
import sys

# 读取 Markdown 文件
with open(r'C:\Users\16459\.openclaw\workspace\aclaw-projects\aclaw-desktop\docs\PRD.md', 'r', encoding='utf-8') as f:
    md_content = f.read()

# 转换为 HTML
html_content = markdown.markdown(md_content)

# 添加样式
html_full = f'''
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <title>AClaw 产品规划 PRD</title>
    <style>
        @page {{ size: A4; margin: 2cm; }}
        body {{ font-family: "Microsoft YaHei", "SimHei", Arial, sans-serif; font-size: 12pt; line-height: 1.6; color: #333; }}
        h1 {{ color: #1a1a1a; font-size: 24pt; border-bottom: 3px solid #007acc; padding-bottom: 10px; margin-bottom: 20px; }}
        h2 {{ color: #2c3e50; font-size: 18pt; margin-top: 30px; border-left: 4px solid #007acc; padding-left: 10px; }}
        h3 {{ color: #34495e; font-size: 14pt; margin-top: 20px; }}
        table {{ border-collapse: collapse; width: 100%; margin: 15px 0; }}
        th, td {{ border: 1px solid #bdc3c7; padding: 10px; text-align: left; }}
        th {{ background-color: #3498db; color: white; }}
        tr:nth-child(even) {{ background-color: #f8f9fa; }}
        ul, ol {{ padding-left: 25px; }}
        li {{ margin: 5px 0; }}
        code {{ background-color: #ecf0f1; padding: 2px 6px; border-radius: 3px; font-family: Consolas, monospace; }}
        .done {{ color: #27ae60; }}
        .checkbox {{ margin-right: 8px; }}
    </style>
</head>
<body>
{html_content}
</body>
</html>
'''

# 转换为 PDF
output_path = r'C:\Users\16459\.openclaw\workspace\aclaw-projects\aclaw-desktop\docs\PRD.pdf'

try:
    HTML(string=html_full).write_pdf(output_path)
    print(f"PDF 生成成功: {output_path}")
except Exception as e:
    print(f"错误: {e}")
