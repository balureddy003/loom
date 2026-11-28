#!/usr/bin/env ruby
# Builds docs/onboarding.html from the gate definitions and the page template.
# Usage: ruby scripts/build-onboarding-html.rb
require 'yaml'
require 'json'

root = File.expand_path('..', __dir__)
data = YAML.load_file(File.join(root, 'factories/loom-core/policy/onboarding-gates.yaml'))
template = File.read(File.join(root, 'docs/templates/onboarding.template.html'))
abort 'placeholder /*DATA*/null not found in template' unless template.include?('/*DATA*/null')
json = JSON.generate(data).gsub('</', '<\/')
File.write(File.join(root, 'docs/onboarding.html'), template.sub('/*DATA*/null') { json })
puts "wrote docs/onboarding.html (#{data['gates'].length} gates)"
