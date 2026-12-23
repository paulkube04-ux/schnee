import pyarrow.fs as fs, pyarrow.parquet as pq, pyarrow as pa, os, sys, json, concurrent.futures as cf
s3 = fs.S3FileSystem(anonymous=True, region='us-west-2', proxy_options=os.environ['HTTPS_PROXY'], tls_ca_file_path='/root/.ccr/ca-bundle.crt')
theme, typ, cols, out = sys.argv[1], sys.argv[2], sys.argv[3].split(','), sys.argv[4]
X0, X1, Y0, Y1 = 13.385, 13.455, 52.52, 52.562
fl = [f.path for f in s3.get_file_info(fs.FileSelector(f'overturemaps-us-west-2/release/2026-12-16.0/theme={theme}/type={typ}/'))]
def scan(p):
    f = pq.ParquetFile(p, filesystem=s3); md = f.metadata; sch = md.schema.to_arrow_schema()
    names = [md.schema.column(i).path for i in range(md.num_columns)]
    ix = {n: names.index(n) for n in ['bbox.xmin', 'bbox.xmax', 'bbox.ymin', 'bbox.ymax']}
    hit = []
    for r in range(md.num_row_groups):
        rg = md.row_group(r); st = {k: rg.column(i).statistics for k, i in ix.items()}
        if st['bbox.xmin'].min < X1 and st['bbox.xmax'].max > X0 and st['bbox.ymin'].min < Y1 and st['bbox.ymax'].max > Y0: hit.append(r)
    return p, hit
res = []
with cf.ThreadPoolExecutor(8) as ex:
    for p, hit in ex.map(scan, fl):
        if hit: res.append((p, hit)); print(p[-60:], hit, flush=True)
tabs = []
for p, hit in res:
    f = pq.ParquetFile(p, filesystem=s3)
    for r in hit:
        t = f.read_row_group(r, columns=cols + ['bbox'])
        b = t.column('bbox').combine_chunks()
        import pyarrow.compute as pc
        m = pc.and_(pc.and_(pc.less(b.field('xmin'), X1), pc.greater(b.field('xmax'), X0)), pc.and_(pc.less(b.field('ymin'), Y1), pc.greater(b.field('ymax'), Y0)))
        tabs.append(t.filter(m)); print('rg', r, tabs[-1].num_rows, flush=True)
pq.write_table(pa.concat_tables(tabs, promote_options='default'), out); print('done')
