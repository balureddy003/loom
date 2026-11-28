#!/usr/bin/env ruby
# Builds the visual control tower prototype, docs/prototype/control-tower.html, from the real loom-core files.
# Data comes from the ledger, orders, operations, factory and context packs in the working tree.
# A few fields the files do not hold yet (what each order is waiting for, per-gate status) are annotations below.
# Usage: ruby scripts/build-control-tower-prototype.rb
require 'yaml'
require 'json'

root = File.expand_path('..', __dir__)
fdir = File.join(root, 'factories/loom-core')
ledger = YAML.load_file(File.join(fdir, 'orders/ledger.yaml'))['orders']
ops = YAML.load_file(File.join(fdir, 'operations.yaml'))
factory = YAML.load_file(File.join(fdir, 'factory.yaml'))

# Prototype-only annotations: facts from the PR hand-off notes that no schema field holds yet.
ANNOT = {
  'ord_000001' => {
    'station' => 'release',
    'waitingFor' => 'you',
    'summary' => 'All 3 PRs accepted by the inspector. Waiting for your review, the CI job, the merge and the tag.',
    'gateStatus' => %w[met met met met met met open],
    # Real history of this order from the PR hand-off notes. The per-step cost split is an ESTIMATE.
    'history' => [
      { 'station' => 'inbox', 'text' => 'Order #1 enters the inbox', 'cost' => 0 },
      { 'station' => 'plan', 'text' => 'Planned, then re-planned with the maintainer decisions', 'cost' => 1.0 },
      { 'station' => 'build', 'text' => 'PR A built, iteration 1: examples and the Node validator', 'cost' => 5.0 },
      { 'station' => 'inspect', 'text' => 'Inspector rejects PR A: one stale reference', 'cost' => 5.0, 'flash' => true },
      { 'station' => 'build', 'text' => 'Iteration 2 fixes it and tightens the matcher', 'cost' => 5.5 },
      { 'station' => 'inspect', 'text' => 'Inspector accepts PR A', 'cost' => 5.5, 'flash' => true },
      { 'station' => 'build', 'text' => 'PR B built: the instances mode and the CI diff', 'cost' => 6.5 },
      { 'station' => 'inspect', 'text' => 'Inspector accepts PR B', 'cost' => 7.5, 'flash' => true },
      { 'station' => 'package', 'text' => 'PR C: release notes and changelog, accepted', 'cost' => 8.5 },
      { 'station' => 'release', 'text' => 'Waiting for you: review, CI job, merge and tag', 'cost' => 8.5, 'hold' => true }
    ],
    'needsHuman' => [
      { 'what' => 'Review the diff and approve the writes under spec/', 'why' => 'human-review-spec gate' },
      { 'what' => 'Apply the CI job diff, then point the examples gate at it', 'why' => 'agents cannot edit workflows or policy' },
      { 'what' => 'Push, merge and tag spec-v0.1.0', 'why' => 'git push is denied for agents' }
    ]
  },
  'ord_000005' => { 'needsHuman' => [{ 'what' => 'Register the GitHub App for the spike', 'why' => 'agents cannot create accounts or access keys' }] }
}.freeze

def read_pack(path)
  fm = File.read(path).split(/^---\s*$/, 3)[1]
  YAML.safe_load(fm, permitted_classes: [Time])
end

orders = ledger.map do |o|
  y = YAML.load_file(File.join(fdir, 'orders', o['file']))
  a = ANNOT[o['id']] || {}
  station = a['station'] || { 'in-progress' => 'build', 'in-inspection' => 'inspect', 'accepted' => 'release' }[o['state']] || 'plan'
  gates = y['acceptanceTest']['gates']
  {
    'id' => o['id'], 'title' => o['title'], 'state' => o['state'], 'station' => station,
    'dependsOn' => o['dependsOn'] || [], 'loop' => o['loop'],
    'ceiling' => y['costCeiling']['amount'], 'price' => y['price']['amount'],
    'actual' => o.dig('actuals', 'costUnits'), 'iterations' => o.dig('actuals', 'iterations'),
    'estimated' => o.dig('actuals', 'estimated') != false,
    'outcome' => y['outcome'],
    'gates' => gates.each_with_index.map { |g, i| { 'text' => g, 'status' => (a['gateStatus'] || [])[i] || 'open' } },
    'waitingFor' => a['waitingFor'], 'summary' => a['summary'], 'needsHuman' => a['needsHuman'] || [], 'history' => a['history'] || []
  }
end

packs = Dir[File.join(fdir, 'context/*.md')].sort.map do |p|
  d = read_pack(p)
  { 'id' => d['id'], 'title' => d['title'], 'score' => d.dig('quality', 'score'), 'maxAgeDays' => d.dig('freshness', 'maxAgeDays'), 'owner' => d['owner'] }
end

branch = `git -C #{root} rev-parse --abbrev-ref HEAD`.strip
commit = `git -C #{root} rev-parse --short HEAD`.strip
data = {
  'factory' => { 'id' => factory['id'], 'name' => factory['name'], 'lifecycle' => ops.dig('lifecycle', 'state'), 'paidOrders' => ops.dig('lifecycle', 'paidOrdersAllowed') },
  'stations' => factory['stations'].map { |s| { 'id' => s['id'], 'name' => s['name'], 'limit' => ops.dig('wipLimits', 'perStation', s['id']), 'workCenter' => s['workCenter'], 'kind' => (factory['workCenters'].find { |w| w['id'] == s['workCenter'] } || {})['kind'] } },
  'wipTotalLimit' => ops.dig('wipLimits', 'totalInProgressOrders'),
  'orders' => orders, 'packs' => packs,
  'snapshot' => "Snapshot of the real loom-core files on branch #{branch} at #{commit}"
}

template = File.read(File.join(root, 'docs/prototype/control-tower.template.html'))
abort 'placeholder /*DATA*/null not found' unless template.include?('/*DATA*/null')
json = JSON.generate(data).gsub('</', '<\/')
File.write(File.join(root, 'docs/prototype/control-tower.html'), template.sub('/*DATA*/null') { json })
puts "wrote docs/prototype/control-tower.html (#{orders.length} orders, #{packs.length} packs, #{branch} #{commit})"
